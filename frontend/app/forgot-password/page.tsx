import type { Metadata } from "next";
import { Suspense } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password — ClipForge AI",
  description: "Reset your ClipForge account password securely.",
};

export default function ForgotPasswordPage() {
  return (
    <div className="relative isolate min-h-screen bg-[#fbf9ff] text-[#171126]">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        aria-hidden
        style={{
          background:
            "radial-gradient(ellipse at 8% 0%, rgba(196,160,255,0.22), transparent 42%), radial-gradient(ellipse at 92% 100%, rgba(167,139,250,0.18), transparent 40%), #fbf9ff",
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col pt-20">
        <main className="mx-auto grid w-[min(1040px,calc(100%-2rem))] flex-1 grid-cols-1 items-center gap-10 py-6 sm:py-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <section className="max-w-[440px]" aria-labelledby="intro-title">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#efe6ff] px-3 py-1.5 font-sans text-[10px] font-extrabold tracking-[0.08em] text-[#7c3aed] uppercase">
              <KeyRound className="h-3 w-3" strokeWidth={2.4} aria-hidden />
              Account recovery
            </div>
            <h1
              id="intro-title"
              className="mt-5 font-display text-[clamp(2rem,4vw,2.85rem)] leading-[1.08] font-black tracking-[-0.045em] text-[#171126]"
            >
              Get back into
              <br />
              <span className="bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#4f46e5] bg-clip-text text-transparent">
                your workspace
              </span>
            </h1>
            <p className="mt-4 max-w-[380px] font-sans text-[15px] leading-[1.7] text-[#5b5568]">
              We’ll email you a one-time link so you can set a new password
              safely. Your clips and projects stay exactly where you left them.
            </p>
            <div className="mt-7 flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#efe6ff] text-[#7c3aed]">
                <ShieldCheck className="h-4 w-4" strokeWidth={2.2} aria-hidden />
              </span>
              <div>
                <p className="font-sans text-[14px] font-bold text-[#171126]">
                  Secure Firebase reset
                </p>
                <p className="mt-0.5 font-sans text-[13px] text-[#6e687b]">
                  Links expire automatically and only work for your account.
                </p>
              </div>
            </div>
          </section>

          <div className="mx-auto w-full max-w-[420px] lg:mx-0 lg:justify-self-end">
            <Suspense fallback={null}>
              <ForgotPasswordForm />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
