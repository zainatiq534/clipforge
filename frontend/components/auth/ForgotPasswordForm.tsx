"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, MailCheck } from "lucide-react";
import { AuthInput } from "@/components/auth/AuthFields";
import {
  firebaseAuthErrorMessage,
  sendResetPasswordEmail,
} from "@/lib/auth";
import { validateEmail } from "@/lib/authValidation";
import { authHref } from "@/lib/authRedirect";
import { useToast } from "@/components/ui/Toast";

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const { toastError, toastSuccess } = useToast();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      toastError("Invalid email", emailErr);
      return;
    }

    setPending(true);
    setError("");
    try {
      await sendResetPasswordEmail(email.trim());
      setSent(true);
      toastSuccess(
        "Reset email sent",
        "Check your inbox for a link to create a new password.",
      );
    } catch (err) {
      const text = firebaseAuthErrorMessage(err);
      setError(text);
      toastError("Couldn’t send reset email", text);
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className="w-full rounded-[22px] border border-[#efeaf8] bg-white p-7 shadow-[0_20px_50px_rgba(74,37,128,0.1)] sm:p-8"
      aria-labelledby="forgot-title"
    >
      <h2
        id="forgot-title"
        className="font-display text-[1.65rem] font-extrabold tracking-tight text-[#171126]"
      >
        Reset password
      </h2>
      <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-[#777184]">
        Enter the email linked to your ClipForge account and we’ll send a secure
        reset link.
      </p>

      {sent ? (
        <div className="mt-6 rounded-2xl border border-[#c7efd8] bg-[#edfff5] px-4 py-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1f8a56] shadow-sm">
              <MailCheck className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div>
              <p className="font-sans text-[13px] font-bold text-[#1a4d35]">
                Check your email
              </p>
              <p className="mt-1 font-sans text-[12px] leading-relaxed text-[#3d6b55]">
                We sent a reset link to <strong>{email.trim()}</strong>. It may
                take a minute to arrive. Don’t forget to check spam.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="mt-4 font-sans text-[12px] font-semibold text-[#4f46e5] hover:underline"
            onClick={() => setSent(false)}
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => void onSubmit(e)}
          noValidate
          className="mt-6 space-y-4"
        >
          <AuthInput
            id="email"
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            error={error}
            disabled={pending}
          />

          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#4f46e5] font-sans text-[14px] font-bold text-white shadow-[0_12px_28px_rgba(124,58,237,0.28)] transition hover:-translate-y-px hover:shadow-[0_14px_32px_rgba(124,58,237,0.34)] disabled:opacity-60"
          >
            {pending ? "Sending…" : "Send reset link"}
            <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          </button>
        </form>
      )}

      <p className="mt-5 text-center font-sans text-[13px] text-[#777184]">
        Remembered your password?{" "}
        <Link
          href={authHref("login", searchParams.get("next"))}
          className="font-semibold text-[#4f46e5] hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </section>
  );
}
