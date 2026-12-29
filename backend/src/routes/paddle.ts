import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
  isPaddleBillingConfigured,
  planForPriceId,
} from "../services/paddleCatalog.js";
import {
  createPaddleCheckoutTransaction,
  fetchPaddleTransaction,
  findLatestPaidTransactionForUid,
  getCheckoutIntent,
  isPaddleApiConfigured,
  isPaddleTransactionPaid,
  type PaddleTransaction,
} from "../services/paddleClient.js";
import { getStorageQuotaForUser } from "../services/storage.js";
import { updateUserPlanFromPaddle } from "../services/users.js";
import type { PaidPlanId } from "../services/paddleCatalog.js";
import { isPaidPlanId } from "../services/paddleCatalog.js";

function planFromTransaction(txn: PaddleTransaction): PaidPlanId | null {
  const planFromCustom =
    typeof txn.custom_data?.plan === "string" &&
    isPaidPlanId(txn.custom_data.plan as PaidPlanId)
      ? (txn.custom_data.plan as PaidPlanId)
      : null;
  const priceId =
    txn.items?.map((i) => i?.price?.id).find((id): id is string => !!id) ??
    null;
  return planFromCustom ?? planForPriceId(priceId);
}

async function unlockFromTransaction(uid: string, txn: PaddleTransaction) {
  const plan = planFromTransaction(txn);
  if (!plan) {
    throw Object.assign(
      new Error("Could not map this Paddle payment to a ClipForge plan."),
      { status: 400 },
    );
  }
  const priceId =
    txn.items?.map((i) => i?.price?.id).find((id): id is string => !!id) ??
    null;
  try {
    const user = await updateUserPlanFromPaddle(uid, plan, {
      customerId: txn.customer_id ?? null,
      subscriptionId: txn.subscription_id ?? txn.id,
      status: txn.status ?? "completed",
      priceId,
    });
    const storage = await getStorageQuotaForUser(uid);
    return { user, storage, planId: plan, transactionId: txn.id };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (/ETIMEDOUT|UNAVAILABLE|No connection|fetch failed/i.test(detail)) {
      throw Object.assign(
        new Error(
          "Paid on Paddle, but ClipForge could not save the plan (database connection timed out). Restart the backend with `npm run dev` (IPv4 mode), then click Sync plan from Paddle.",
        ),
        { status: 503 },
      );
    }
    throw error;
  }
}

/** Authenticated billing routes (JSON body). Mount at /billing/paddle */
export const paddleRouter = Router();

/** Webhook only (raw body). Mount at /billing/paddle/webhook */
export const paddleWebhookRouter = Router();

const checkoutSchema = z.object({
  planId: z.enum(["creator", "studio"]),
  email: z.string().email().optional(),
});

const confirmSchema = z.object({
  transactionId: z.string().min(5),
});

function statusFromError(error: unknown, fallback = 500): number {
  if (
    error instanceof Error &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
  ) {
    return Number((error as { status: number }).status) || fallback;
  }
  return fallback;
}

/**
 * Creates a Paddle transaction for overlay checkout.
 * The txn appears in the Paddle sandbox/live dashboard right away.
 */
paddleRouter.post(
  "/checkout",
  requireAuth,
  async (req: AuthedRequest, res) => {
    try {
      if (!isPaddleApiConfigured()) {
        res.status(500).json({
          error:
            "Paddle API is not configured. Set PADDLE_API_KEY and price IDs in backend/.env",
        });
        return;
      }

      const body = checkoutSchema.parse(req.body ?? {});
      const { transactionId, plan } = await createPaddleCheckoutTransaction({
        plan: body.planId,
        uid: req.uid!,
        email: body.email ?? req.email ?? null,
      });

      res.status(201).json({
        transactionId,
        planId: plan,
        environment: env.paddle.env,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: error.issues[0]?.message ?? "Invalid body" });
        return;
      }
      console.error("[paddle/checkout]", error);
      res.status(statusFromError(error)).json({
        error:
          error instanceof Error
            ? error.message
            : "Could not create Paddle checkout.",
      });
    }
  },
);

/**
 * Client confirm after checkout.completed — unlocks the plan without waiting
 * for webhooks (needed on localhost where Paddle can't reach the API).
 */
paddleRouter.post(
  "/confirm",
  requireAuth,
  async (req: AuthedRequest, res) => {
    try {
      if (!isPaddleApiConfigured()) {
        res.status(500).json({
          error: "Paddle API is not configured.",
        });
        return;
      }

      const body = confirmSchema.parse(req.body ?? {});
      const intent = getCheckoutIntent(body.transactionId);
      const txn = await fetchPaddleTransaction(body.transactionId);

      if (!isPaddleTransactionPaid(txn.status)) {
        res.status(409).json({
          error: `Payment not completed yet (status: ${txn.status ?? "unknown"}).`,
          status: txn.status ?? null,
        });
        return;
      }

      const uidFromTxn =
        typeof txn.custom_data?.uid === "string"
          ? txn.custom_data.uid
          : intent?.uid ?? null;
      if (!uidFromTxn || uidFromTxn !== req.uid) {
        res.status(403).json({
          error: "This Paddle payment does not belong to your account.",
        });
        return;
      }

      // Prefer mapped plan from custom_data; fall back to checkout intent.
      if (!txn.custom_data?.plan && intent?.plan) {
        txn.custom_data = {
          ...(txn.custom_data ?? {}),
          uid: uidFromTxn,
          plan: intent.plan,
        };
      }

      const unlocked = await unlockFromTransaction(req.uid!, txn);
      res.json({
        ok: true,
        planId: unlocked.planId,
        transactionId: unlocked.transactionId,
        user: unlocked.user,
        storage: unlocked.storage,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: error.issues[0]?.message ?? "Invalid body" });
        return;
      }
      console.error("[paddle/confirm]", error);
      res.status(statusFromError(error)).json({
        error:
          error instanceof Error
            ? error.message
            : "Could not confirm Paddle payment.",
      });
    }
  },
);

/**
 * Pull the latest completed Paddle payment for this user and unlock the plan.
 * Fixes sandbox upgrades that never got a webhook on localhost.
 */
paddleRouter.post("/sync", requireAuth, async (req: AuthedRequest, res) => {
  try {
    if (!isPaddleApiConfigured()) {
      res.status(500).json({ error: "Paddle API is not configured." });
      return;
    }

    const txn = await findLatestPaidTransactionForUid(req.uid!);
    if (!txn) {
      res.status(404).json({
        error:
          "No completed Paddle payment found for your account yet. Finish checkout first.",
      });
      return;
    }

    const unlocked = await unlockFromTransaction(req.uid!, txn);
    res.json({
      ok: true,
      planId: unlocked.planId,
      transactionId: unlocked.transactionId,
      user: unlocked.user,
      storage: unlocked.storage,
    });
  } catch (error) {
    console.error("[paddle/sync]", error);
    res.status(statusFromError(error)).json({
      error:
        error instanceof Error
          ? error.message
          : "Could not sync Paddle payment.",
    });
  }
});

/**
 * Paddle Billing webhook.
 * Configure URL: POST {API}/billing/paddle/webhook
 * Needs raw body (see index.ts).
 */
paddleWebhookRouter.post("/", async (req: Request, res: Response) => {
  try {
    if (!isPaddleBillingConfigured()) {
      res.status(500).json({
        ok: false,
        error:
          "Paddle webhook not configured. Set PADDLE_WEBHOOK_SECRET in backend/.env",
      });
      return;
    }

    const signature = req.headers["paddle-signature"];
    if (typeof signature !== "string" || !signature) {
      res.status(401).json({ ok: false, error: "Missing paddle-signature" });
      return;
    }

    const raw =
      typeof req.body === "string"
        ? req.body
        : Buffer.isBuffer(req.body)
          ? req.body.toString("utf8")
          : "";

    if (!raw) {
      res.status(400).json({ ok: false, error: "Empty body" });
      return;
    }

    if (!verifyPaddleSignature(raw, signature, env.paddle.webhookSecret)) {
      res.status(401).json({ ok: false, error: "Invalid signature" });
      return;
    }

    const event = JSON.parse(raw) as {
      event_type?: string;
      data?: {
        id?: string;
        customer_id?: string;
        status?: string;
        custom_data?: { uid?: string } | null;
        items?: Array<{ price?: { id?: string } | null }>;
      };
    };

    const type = event.event_type ?? "";
    const handled =
      type.startsWith("subscription.") ||
      type === "transaction.completed";

    if (!handled || !event.data) {
      res.json({ ok: true, ignored: true });
      return;
    }

    const priceId =
      event.data.items?.map((i) => i.price?.id).find((id): id is string => !!id) ??
      null;
    const plan = planForPriceId(priceId);
    const uid =
      typeof event.data.custom_data?.uid === "string"
        ? event.data.custom_data.uid
        : null;

    const status = (event.data.status ?? "").toLowerCase();
    const entitled =
      status === "active" ||
      status === "trialing" ||
      type === "transaction.completed" ||
      type === "subscription.activated" ||
      type === "subscription.created" ||
      type === "subscription.resumed" ||
      type === "subscription.updated";

    const canceled =
      status === "canceled" ||
      status === "cancelled" ||
      type === "subscription.canceled" ||
      type === "subscription.paused";

    if (!uid) {
      console.warn("[paddle/webhook] missing custom_data.uid", type);
      res.json({ ok: true, skipped: "no_uid" });
      return;
    }

    if (canceled) {
      await updateUserPlanFromPaddle(uid, "free", {
        customerId: event.data.customer_id ?? null,
        subscriptionId: event.data.id ?? null,
        status: status || "canceled",
        priceId,
      });
      res.json({ ok: true, plan: "free" });
      return;
    }

    if (entitled && plan) {
      await updateUserPlanFromPaddle(uid, plan, {
        customerId: event.data.customer_id ?? null,
        subscriptionId: event.data.id ?? null,
        status: status || "active",
        priceId,
      });
      res.json({ ok: true, plan });
      return;
    }

    res.json({ ok: true, skipped: "no_plan_change" });
  } catch (error) {
    console.error("[paddle/webhook]", error);
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "Webhook failed",
    });
  }
});

/**
 * Paddle signature: `ts=...;h1=...`
 * https://developer.paddle.com/webhooks/signature-verification
 */
function verifyPaddleSignature(
  rawBody: string,
  header: string,
  secret: string,
): boolean {
  const parts = Object.fromEntries(
    header.split(";").map((p) => {
      const [k, ...rest] = p.trim().split("=");
      return [k, rest.join("=")];
    }),
  ) as { ts?: string; h1?: string };

  if (!parts.ts || !parts.h1) return false;

  const payload = `${parts.ts}:${rawBody}`;
  const computed = createHmac("sha256", secret).update(payload).digest("hex");

  try {
    const a = Buffer.from(computed, "hex");
    const b = Buffer.from(parts.h1, "hex");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
