"use client";

import { useEffect } from "react";
import { Loader2 } from "lucide-react";

type GoogleAuthOverlayProps = {
  open: boolean;
  /** Shown under the spinner while Google auth runs */
  message?: string;
};

/**
 * Full-viewport blur veil for Google sign-in.
 * Google account picking still happens on Google’s secure page (required),
 * but ClipForge first shows this modal backdrop instead of a browser popup.
 */
export function GoogleAuthOverlay({
  open,
  message = "Connecting to Google…",
}: GoogleAuthOverlayProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-auth-title"
      aria-busy="true"
    >
      {/* Blurred page behind */}
      <div
        className="absolute inset-0 bg-[#12081f]/45 backdrop-blur-xl backdrop-saturate-150"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(167,139,250,0.22),transparent_55%)]"
        aria-hidden
      />

      <div className="relative z-10 w-full max-w-[360px] rounded-[22px] border border-white/70 bg-white/95 p-7 shadow-[0_28px_80px_rgba(55,20,100,0.35)] backdrop-blur-md">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#ece4f8] bg-[#f7f2ff]">
          <GoogleGlyph className="h-6 w-6" />
        </div>
        <h2
          id="google-auth-title"
          className="mt-4 text-center font-display text-[1.2rem] font-extrabold tracking-tight text-[#171126]"
        >
          Continue with Google
        </h2>
        <p className="mt-1.5 text-center font-sans text-[13px] leading-relaxed text-[#6e687b]">
          {message}
        </p>
        <div className="mt-5 flex items-center justify-center gap-2 font-sans text-[12px] font-semibold text-[#7c3aed]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Please wait
        </div>
      </div>
    </div>
  );
}

function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
