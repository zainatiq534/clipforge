"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { GoogleAuthOverlay } from "@/components/auth/GoogleAuthOverlay";
import {
  AuthInput,
  AuthPasswordInput,
  GoogleGlyph,
} from "@/components/auth/AuthFields";
import {
  completeGoogleRedirect,
  firebaseAuthErrorMessage,
  loginWithEmail,
  loginWithGoogle,
} from "@/lib/auth";
import {
  validateEmail,
  type FieldErrors,
} from "@/lib/authValidation";
import { authHref, safeNextPath } from "@/lib/authRedirect";
import { softReplace } from "@/lib/softNavigate";
import { useToast } from "@/components/ui/Toast";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const { toastError, toastSuccess } = useToast();

  const [pending, setPending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    void (async () => {
      try {
        const done = await completeGoogleRedirect();
        if (!done) return;
        setGoogleBusy(true);
        window.location.assign(safeNextPath(done.nextPath));
      } catch (error) {
        setGoogleBusy(false);
        toastError("Google sign-in failed", firebaseAuthErrorMessage(error));
      }
    })();
  }, [router, toastError]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;
    if (!password) nextErrors.password = "Password is required.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toastError("Check your details", "Fix the highlighted fields, then try again.");
      return;
    }

    setPending(true);
    try {
      await loginWithEmail(email.trim(), password);
      toastSuccess("Signed in", "Welcome back.");
      // Hard navigation so the session cookie is on the next document request
      // (avoids soft-nav races with AuthGate / middleware).
      window.location.assign(nextPath);
    } catch (error) {
      const text = firebaseAuthErrorMessage(error);
      toastError("Sign-in failed", text);
      setErrors({ password: text });
      setPending(false);
    }
  }

  async function onGoogleClick() {
    // Open the Google popup in the same click turn (before React re-render).
    const pending = loginWithGoogle({ nextPath });
    try {
      const result = await pending;
      if (result.redirected) {
        setGoogleBusy(true);
        return;
      }
      setGoogleBusy(true);
      toastSuccess("Signed in", "Welcome back.");
      window.location.assign(nextPath);
    } catch (error) {
      toastError("Google sign-in failed", firebaseAuthErrorMessage(error));
      setGoogleBusy(false);
    }
  }

  const forgotHref = `/forgot-password${
    email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""
  }`;

  return (
    <>
      <GoogleAuthOverlay
        open={googleBusy}
        message="Finishing Google sign-in…"
      />
      <section
        className="w-full rounded-[22px] border border-[#efeaf8] bg-white p-7 shadow-[0_20px_50px_rgba(74,37,128,0.1)] sm:p-8"
        aria-labelledby="form-title"
      >
        <h2
          id="form-title"
          className="font-display text-[1.65rem] font-extrabold tracking-tight text-[#171126]"
        >
          Sign in
        </h2>
        <p className="mt-1.5 font-sans text-[13px] text-[#777184]">
          Enter your details to continue.
        </p>

        <button
          type="button"
          disabled={pending || googleBusy}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#e8e1f1] bg-white font-sans text-[13px] font-semibold text-[#30283d] transition hover:bg-[#faf8ff] disabled:opacity-60"
          onClick={() => void onGoogleClick()}
        >
          <GoogleGlyph className="h-4 w-4" />
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 font-sans text-[11px] text-[#a39aaa]">
          <span className="h-px flex-1 bg-[#eee8f5]" />
          or
          <span className="h-px flex-1 bg-[#eee8f5]" />
        </div>

        <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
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
              setErrors((prev) => ({ ...prev, email: "" }));
            }}
            error={errors.email}
            disabled={pending || googleBusy}
          />

          <AuthPasswordInput
            id="password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((prev) => ({ ...prev, password: "" }));
            }}
            error={errors.password}
            disabled={pending || googleBusy}
            trailingLabel={
              <Link
                href={forgotHref}
                className="font-sans text-[12px] font-semibold text-[#4f46e5] hover:underline"
              >
                Forgot password?
              </Link>
            }
          />

          <button
            type="submit"
            disabled={pending || googleBusy}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#4f46e5] font-sans text-[14px] font-bold text-white shadow-[0_12px_28px_rgba(124,58,237,0.28)] transition hover:-translate-y-px hover:shadow-[0_14px_32px_rgba(124,58,237,0.34)] disabled:opacity-60"
          >
            {pending ? "Signing in…" : "Log In"}
            <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          </button>
        </form>

        <p className="mt-5 text-center font-sans text-[13px] text-[#777184]">
          New to ClipForge?{" "}
          <Link
            href={authHref("signup", searchParams.get("next"))}
            className="font-semibold text-[#4f46e5] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </section>
    </>
  );
}
