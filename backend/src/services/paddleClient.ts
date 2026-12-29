import { Environment, Paddle } from "@paddle/paddle-node-sdk";
import { env } from "../config/env.js";
import type { PaidPlanId } from "./paddleCatalog.js";
import { planForPriceId } from "./paddleCatalog.js";

const PRICE_BY_PLAN: Record<PaidPlanId, string> = {
  creator: env.paddle.priceCreator,
  studio: env.paddle.priceStudio,
};

/** Remember checkouts we created so confirm can unlock even if list/filter fails. */
const checkoutIntents = new Map<
  string,
  { uid: string; plan: PaidPlanId; createdAt: number }
>();

let paddleClient: Paddle | null = null;

function getPaddle(): Paddle {
  if (!env.paddle.apiKey) {
    throw Object.assign(new Error("Paddle API is not configured"), {
      status: 500,
    });
  }
  if (!paddleClient) {
    paddleClient = new Paddle(env.paddle.apiKey, {
      environment:
        env.paddle.env === "production"
          ? Environment.production
          : Environment.sandbox,
    });
  }
  return paddleClient;
}

export function isPaddleApiConfigured() {
  return Boolean(
    env.paddle.apiKey &&
      env.paddle.priceCreator &&
      env.paddle.priceStudio,
  );
}

export type PaddleTransaction = {
  id: string;
  status?: string;
  customer_id?: string | null;
  subscription_id?: string | null;
  custom_data?: { uid?: string; plan?: string } | null;
  items?: Array<{ price?: { id?: string } | null } | null> | null;
};

function asError(error: unknown, fallback: string, status = 502): Error {
  const detail =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error &&
          "detail" in error &&
          typeof (error as { detail?: unknown }).detail === "string"
        ? (error as { detail: string }).detail
        : fallback;

  // Node undici / DNS failures often surface as bare "fetch failed"
  const message =
    /fetch failed/i.test(detail)
      ? "Could not reach Paddle API from the server. Check internet/VPN, then restart the backend with IPv4 DNS (npm run dev)."
      : detail || fallback;

  return Object.assign(new Error(message), { status });
}

function mapTransaction(raw: {
  id: string;
  status?: string;
  customerId?: string | null;
  subscriptionId?: string | null;
  customData?: Record<string, unknown> | null;
  details?: { totals?: unknown } | null;
  items?: Array<{
    price?: { id?: string } | null;
  } | null>;
}): PaddleTransaction {
  const custom = raw.customData ?? null;
  return {
    id: raw.id,
    status: raw.status,
    customer_id: raw.customerId ?? null,
    subscription_id: raw.subscriptionId ?? null,
    custom_data: custom
      ? {
          uid: typeof custom.uid === "string" ? custom.uid : undefined,
          plan: typeof custom.plan === "string" ? custom.plan : undefined,
        }
      : null,
    items: (raw.items ?? []).map((item) => ({
      price: item?.price?.id ? { id: item.price.id } : null,
    })),
  };
}

export function isPaddleTransactionPaid(status: string | undefined): boolean {
  const s = (status ?? "").toLowerCase();
  return s === "completed" || s === "paid" || s === "billed";
}

export function getCheckoutIntent(transactionId: string) {
  return checkoutIntents.get(transactionId) ?? null;
}

/** Read a transaction from Paddle (sandbox or live). */
export async function fetchPaddleTransaction(
  transactionId: string,
): Promise<PaddleTransaction> {
  if (!isPaddleApiConfigured()) {
    throw Object.assign(new Error("Paddle API is not configured"), {
      status: 500,
    });
  }

  try {
    const txn = await getPaddle().transactions.get(transactionId);
    return mapTransaction(txn);
  } catch (error) {
    throw asError(error, "Could not load Paddle transaction");
  }
}

/**
 * Find the newest completed transaction whose custom_data.uid matches.
 * Used when webhooks never arrived (localhost) but payment exists in Paddle.
 */
export async function findLatestPaidTransactionForUid(
  uid: string,
): Promise<PaddleTransaction | null> {
  if (!isPaddleApiConfigured()) {
    throw Object.assign(new Error("Paddle API is not configured"), {
      status: 500,
    });
  }

  try {
    const collection = getPaddle().transactions.list({
      status: ["completed"],
      orderBy: "created_at[DESC]",
      perPage: 30,
    });

    // SDK collection is async-iterable / has next()
    const firstPage = await collection.next();
    const rows = Array.isArray(firstPage) ? firstPage : [];

    for (const raw of rows) {
      const txn = mapTransaction(raw);
      if (txn.custom_data?.uid === uid) return txn;
    }

    // Fall back to any remembered intent for this user (recent).
    const now = Date.now();
    for (const [txnId, intent] of checkoutIntents) {
      if (intent.uid !== uid) continue;
      if (now - intent.createdAt > 1000 * 60 * 60 * 24) continue;
      try {
        const txn = await fetchPaddleTransaction(txnId);
        if (isPaddleTransactionPaid(txn.status)) return txn;
      } catch {
        /* try next */
      }
    }

    return null;
  } catch (error) {
    throw asError(error, "Could not list Paddle transactions");
  }
}

/**
 * Create a Paddle Billing transaction so checkout shows up in the
 * sandbox/live dashboard immediately (draft → completed after pay).
 */
export async function createPaddleCheckoutTransaction(input: {
  plan: PaidPlanId;
  uid: string;
  email?: string | null;
}): Promise<{ transactionId: string; plan: PaidPlanId }> {
  if (!isPaddleApiConfigured()) {
    throw Object.assign(new Error("Paddle API is not configured"), {
      status: 500,
    });
  }

  const priceId = PRICE_BY_PLAN[input.plan];
  if (!priceId || !planForPriceId(priceId)) {
    throw Object.assign(new Error(`No Paddle price mapped for ${input.plan}`), {
      status: 500,
    });
  }

  try {
    const paddle = getPaddle();
    let customerId: string | undefined;

    // Prefill checkout email when possible (SDK create uses customerId, not inline email).
    if (input.email?.trim()) {
      try {
        const customer = await paddle.customers.create({
          email: input.email.trim(),
        });
        customerId = customer.id;
      } catch {
        // Customer may already exist — checkout can still collect email.
        customerId = undefined;
      }
    }

    const txn = await paddle.transactions.create({
      items: [{ priceId, quantity: 1 }],
      collectionMode: "automatic",
      customData: { uid: input.uid, plan: input.plan },
      ...(customerId ? { customerId } : {}),
    });

    checkoutIntents.set(txn.id, {
      uid: input.uid,
      plan: input.plan,
      createdAt: Date.now(),
    });

    return { transactionId: txn.id, plan: input.plan };
  } catch (error) {
    throw asError(error, "Paddle transaction create failed");
  }
}
