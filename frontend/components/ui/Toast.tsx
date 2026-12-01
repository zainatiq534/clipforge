"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
};

type ToastInput = {
  tone?: ToastTone;
  title: string;
  description?: string;
  durationMs?: number;
};

type ToastContextValue = {
  pushToast: (input: ToastInput) => void;
  toastSuccess: (title: string, description?: string) => void;
  toastError: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

let toastSeq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (input: ToastInput) => {
      const id = `toast-${++toastSeq}`;
      const tone = input.tone ?? "info";
      setItems((prev) => [
        ...prev.slice(-3),
        {
          id,
          tone,
          title: input.title,
          description: input.description,
        },
      ]);
      const duration = input.durationMs ?? (tone === "error" ? 5500 : 4200);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      pushToast,
      toastSuccess: (title, description) =>
        pushToast({ tone: "success", title, description }),
      toastError: (title, description) =>
        pushToast({ tone: "error", title, description }),
    }),
    [pushToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-[4.75rem] z-[80] flex flex-col items-end gap-2 px-4 sm:px-6"
        aria-live="polite"
        aria-relevant="additions"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "pointer-events-auto w-full max-w-[360px] overflow-hidden rounded-2xl border bg-white shadow-[0_18px_40px_rgba(40,20,70,0.14)]",
                item.tone === "error" && "border-[#ffd0db]",
                item.tone === "success" && "border-[#c7efd8]",
                item.tone === "info" && "border-[#e8e1f1]",
              )}
              role="status"
            >
              <div className="flex items-start gap-3 px-3.5 py-3">
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    item.tone === "error" && "bg-[#fff0f3] text-[#c23b5a]",
                    item.tone === "success" && "bg-[#edfff5] text-[#1f8a56]",
                    item.tone === "info" && "bg-[#f4effc] text-[#7c3aed]",
                  )}
                >
                  {item.tone === "success" ? (
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
                  ) : (
                    <CircleAlert className="h-4 w-4" strokeWidth={2.2} />
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="font-sans text-[13px] font-bold text-[#1a1525]">
                    {item.title}
                  </p>
                  {item.description ? (
                    <p className="mt-0.5 font-sans text-[12px] leading-relaxed text-[#6e687b]">
                      {item.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9a93a8] transition hover:bg-[#f5f2fa] hover:text-[#4a4458]"
                  aria-label="Dismiss"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
