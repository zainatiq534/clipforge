"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { initializePaddle, type Paddle, type PaddleEventData } from "@paddle/paddle-js";
import {
  isPaddleCheckoutReady,
  PADDLE_CLIENT_TOKEN,
  PADDLE_ENV,
  type PaidPlanId,
} from "@/lib/paddle-catalog";

type OpenCheckoutOpts = {
  plan: PaidPlanId;
  /** Paddle transaction id from POST /billing/paddle/checkout */
  transactionId: string;
  email?: string;
  onCompleted?: () => void;
  onClosed?: () => void;
  onError?: (message: string) => void;
};

export function usePaddle() {
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const pendingRef = useRef<{
    onCompleted?: () => void;
    onClosed?: () => void;
    onError?: (message: string) => void;
  } | null>(null);

  useEffect(() => {
    if (!PADDLE_CLIENT_TOKEN) return;
    let live = true;

    const onEvent = (event: PaddleEventData) => {
      const pending = pendingRef.current;
      if (!pending) return;

      if (event.name === "checkout.completed") {
        pending.onCompleted?.();
        pendingRef.current = null;
        return;
      }

      if (event.name === "checkout.closed") {
        pending.onClosed?.();
        pendingRef.current = null;
        return;
      }

      if (event.name === "checkout.error") {
        const detail =
          typeof event.data === "object" &&
          event.data &&
          "error" in event.data &&
          typeof (event.data as { error?: { detail?: string } }).error?.detail ===
            "string"
            ? (event.data as { error: { detail: string } }).error.detail
            : "Paddle checkout error";
        pending.onError?.(detail);
        pendingRef.current = null;
      }
    };

    void initializePaddle({
      environment: PADDLE_ENV,
      token: PADDLE_CLIENT_TOKEN,
      eventCallback: onEvent,
    })
      .then((instance) => {
        if (live && instance) setPaddle(instance);
      })
      .catch((err) => {
        console.warn("[paddle] init failed", err);
      });

    return () => {
      live = false;
      pendingRef.current = null;
    };
  }, []);

  const openCheckout = useCallback(
    (opts: OpenCheckoutOpts) => {
      if (!paddle || !opts.transactionId) return false;

      pendingRef.current = {
        onCompleted: opts.onCompleted,
        onClosed: opts.onClosed,
        onError: opts.onError,
      };

      paddle.Checkout.open({
        transactionId: opts.transactionId,
        ...(opts.email ? { customer: { email: opts.email } } : {}),
        settings: {
          displayMode: "overlay",
          theme: "light",
          successUrl:
            typeof window !== "undefined"
              ? `${window.location.origin}/dashboard/settings?tab=storage&paid=1`
              : undefined,
        },
      });

      return true;
    },
    [paddle],
  );

  return {
    paddle,
    ready: Boolean(paddle) && isPaddleCheckoutReady(),
    configured: isPaddleCheckoutReady(),
    openCheckout,
  };
}
