"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { registerUser } from "@/lib/api";
import { GoogleAuthOverlay } from "@/components/auth/GoogleAuthOverlay";
import {
  AuthInput,
  AuthPasswordInput,
  GoogleGlyph,
  PasswordRulesList,
} from "@/components/auth/AuthFields";
import {
  PhoneCountryInput,
  resolvePhoneValue,
} from "@/components/auth/PhoneCountryInput";
import {
  completeGoogleRedirect,
  firebaseAuthErrorMessage,
  loginWithEmail,
  loginWithGoogle,
} from "@/lib/auth";
import {
  getPasswordRules,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirm,
  type FieldErrors,
} from "@/lib/authValidation";
import { authHref, safeNextPath } from "@/lib/authRedirect";
import { DEFAULT_PHONE_COUNTRY } from "@/lib/phoneCountries";
import { cn } from "@/lib/cn";
import { softReplace } from "@/lib/softNavigate";
import { useToast } from "@/components/ui/Toast";

type SignupFormProps = {
  compact?: boolean;
};

export function SignupForm({ compact = false }: SignupFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const { toastError, toastSuccess } = useToast();

  const [pending, setPending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [countryCode, setCountryCode] = useState(DEFAULT_PHONE_COUNTRY.code);
  const [phoneNational, setPhoneNational] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touchedPassword, setTouchedPassword] = useState(false);

  const passwordRules = useMemo(() => getPasswordRules(password), [password]);

  useEffect(() => {
    void (async () => {
      try {
        const done = await completeGoogleRedirect();
        if (!done) return;
        setGoogleBusy(true);
        softReplace(router, safeNextPath(done.nextPath));
      } catch (error) {
        setGoogleBusy(false);
        const text = firebaseAuthErrorMessage(error);
        toastError("Google sign-in failed", text);
      }
    })();
  }, [router, toastError]);

  async function onGoogleClick() {
    const pending = loginWithGoogle({ nextPath });
    try {
      const result = await pending;
      if (result.redirected) {
        setGoogleBusy(true);
        return;
      }
      setGoogleBusy(true);
      toastSuccess("Signed in", "Welcome to ClipForge.");
      softReplace(router, nextPath);
    } catch (error) {
      toastError("Google sign-in failed", firebaseAuthErrorMessage(error));
      setGoogleBusy(false);
    }
  }

  function validateAll(): FieldErrors {
    const next: FieldErrors = {};
    const firstErr = validateName(firstName, "First name");
    const lastErr = validateName(lastName, "Last name");
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);
    const confirmErr = validatePasswordConfirm(password, confirmPassword);
    const phone = resolvePhoneValue(countryCode, phoneNational);

    if (firstErr) next.firstName = firstErr;
    if (lastErr) next.lastName = lastErr;
    if (emailErr) next.email = emailErr;
    if (passwordErr) next.password = passwordErr;
    if (confirmErr) next.confirmPassword = confirmErr;
    if (phone.error) next.phone = phone.error;
    return next;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouchedPassword(true);
    const nextErrors = validateAll();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toastError(
        "Check your details",
        "Fix the highlighted fields, then try again.",
      );
      return;
    }

    const phone = resolvePhoneValue(countryCode, phoneNational);
    const displayName = `${firstName.trim()} ${lastName.trim()}`.replace(
      /\s+/g,
      " ",
    );

    setPending(true);
    try {
      await registerUser({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName,
        phone: phone.phone,
        address: "",
      });
      await loginWithEmail(email.trim(), password);
      toastSuccess("Account created", "Welcome to ClipForge.");
      window.location.assign(nextPath);
    } catch (error) {
      const text = firebaseAuthErrorMessage(error);
      toastError("Couldn’t create account", text);
      setErrors({ form: text });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <GoogleAuthOverlay
        open={googleBusy}
        message="Finishing Google sign-in…"
      />
      <section
        className={cn(
          "w-full rounded-[22px] border border-[#efeaf8] bg-white shadow-[0_20px_50px_rgba(74,37,128,0.1)]",
          compact ? "px-5 py-4 sm:px-6 sm:py-5" : "p-7 sm:p-8",
        )}
        aria-labelledby="form-title"
      >
        <h2
          id="form-title"
          className={cn(
            "font-display font-extrabold tracking-tight text-[#171126]",
            compact ? "text-[1.4rem]" : "text-[1.65rem]",
          )}
        >
          Create account
        </h2>
        <p
          className={cn(
            "font-sans text-[#777184]",
            compact ? "mt-1 text-[12px]" : "mt-1.5 text-[13px]",
          )}
        >
          Enter your details to get started.
        </p>

        <button
          type="button"
          disabled={pending || googleBusy}
          className={cn(
            "inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#e8e1f1] bg-white font-sans text-[13px] font-semibold text-[#30283d] transition hover:bg-[#faf8ff] disabled:opacity-60",
            compact ? "mt-3.5 h-10" : "mt-6 h-11",
          )}
          onClick={() => void onGoogleClick()}
        >
          <GoogleGlyph className="h-4 w-4" />
          Continue with Google
        </button>

        <div
          className={cn(
            "flex items-center gap-3 font-sans text-[11px] text-[#a39aaa]",
            compact ? "my-3" : "my-5",
          )}
        >
          <span className="h-px flex-1 bg-[#eee8f5]" />
          or
          <span className="h-px flex-1 bg-[#eee8f5]" />
        </div>

        <form
          onSubmit={(e) => void onSubmit(e)}
          noValidate
          className={compact ? "space-y-2.5" : "space-y-3.5"}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <AuthInput
              id="firstName"
              name="firstName"
              label="First name"
              autoComplete="given-name"
              placeholder="Alex"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                setErrors((prev) => ({ ...prev, firstName: "" }));
              }}
              error={errors.firstName}
              compact={compact}
              disabled={pending || googleBusy}
            />
            <AuthInput
              id="lastName"
              name="lastName"
              label="Last name"
              autoComplete="family-name"
              placeholder="Morgan"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                setErrors((prev) => ({ ...prev, lastName: "" }));
              }}
              error={errors.lastName}
              compact={compact}
              disabled={pending || googleBusy}
            />
          </div>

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
            compact={compact}
            disabled={pending || googleBusy}
          />

          <div>
            <AuthPasswordInput
              id="password"
              name="password"
              label="Password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setTouchedPassword(true);
                setErrors((prev) => ({ ...prev, password: "" }));
              }}
              error={errors.password}
              compact={compact}
              disabled={pending || googleBusy}
            />
            {(touchedPassword || password.length > 0) && (
              <PasswordRulesList rules={passwordRules} compact={compact} />
            )}
          </div>

          <AuthPasswordInput
            id="confirmPassword"
            name="confirmPassword"
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrors((prev) => ({ ...prev, confirmPassword: "" }));
            }}
            error={errors.confirmPassword}
            compact={compact}
            disabled={pending || googleBusy}
          />

          <PhoneCountryInput
            countryCode={countryCode}
            nationalNumber={phoneNational}
            onCountryChange={(code) => {
              setCountryCode(code);
              setErrors((prev) => ({ ...prev, phone: "" }));
            }}
            onNumberChange={(value) => {
              setPhoneNational(value);
              setErrors((prev) => ({ ...prev, phone: "" }));
            }}
            error={errors.phone}
            compact={compact}
            disabled={pending || googleBusy}
          />

          <button
            type="submit"
            disabled={pending || googleBusy}
            className={cn(
              "inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#4f46e5] font-sans text-[14px] font-bold text-white shadow-[0_12px_28px_rgba(124,58,237,0.28)] transition hover:-translate-y-px hover:shadow-[0_14px_32px_rgba(124,58,237,0.34)] disabled:opacity-60",
              compact ? "mt-1 h-11" : "h-12",
            )}
          >
            {pending ? "Creating account…" : "Create account"}
            <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          </button>
        </form>

        <p
          className={cn(
            "text-center font-sans text-[13px] text-[#777184]",
            compact ? "mt-3" : "mt-5",
          )}
        >
          Already have an account?{" "}
          <Link
            href={authHref("login", searchParams.get("next"))}
            className="font-semibold text-[#4f46e5] hover:underline"
          >
            Log In
          </Link>
        </p>
      </section>
    </>
  );
}
