"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { PasswordRule } from "@/lib/authValidation";

export const authInputClass =
  "h-11 w-full rounded-xl border bg-white px-3.5 font-sans text-[13px] text-[#171126] outline-none transition placeholder:text-[#aaa2b5] focus:shadow-[0_0_0_4px_rgba(139,61,255,0.10)] disabled:opacity-60";

export const authInputCompactClass =
  "h-10 w-full rounded-xl border bg-white px-3.5 font-sans text-[13px] text-[#171126] outline-none transition placeholder:text-[#aaa2b5] focus:shadow-[0_0_0_4px_rgba(139,61,255,0.10)] disabled:opacity-60";

function borderClass(error?: string) {
  return error
    ? "border-[#f0a8b8] focus:border-[#e35d7a]"
    : "border-[#e8e1f1] focus:border-[#a66aff]";
}

type FieldShellProps = {
  id: string;
  label: string;
  error?: string;
  compact?: boolean;
  trailingLabel?: ReactNode;
  children: ReactNode;
};

export function AuthFieldShell({
  id,
  label,
  error,
  compact,
  trailingLabel,
  children,
}: FieldShellProps) {
  return (
    <div>
      <div
        className={cn(
          "flex items-center justify-between gap-3",
          compact ? "mb-1" : "mb-1.5",
        )}
      >
        <label
          htmlFor={id}
          className={cn(
            "font-sans font-semibold text-[#30283d]",
            compact ? "text-[11px]" : "text-[12px]",
          )}
        >
          {label}
        </label>
        {trailingLabel}
      </div>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 font-sans text-[11px] font-medium leading-snug text-[#c23b5a]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

type AuthInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  label: string;
  error?: string;
  compact?: boolean;
  trailingLabel?: ReactNode;
  inputClassName?: string;
};

export function AuthInput({
  id,
  label,
  error,
  compact,
  trailingLabel,
  inputClassName,
  ...props
}: AuthInputProps) {
  const fieldId = id ?? props.name ?? "field";
  return (
    <AuthFieldShell
      id={fieldId}
      label={label}
      error={error}
      compact={compact}
      trailingLabel={trailingLabel}
    >
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className={cn(
          compact ? authInputCompactClass : authInputClass,
          borderClass(error),
          inputClassName,
        )}
        {...props}
      />
    </AuthFieldShell>
  );
}

type AuthPasswordInputProps = AuthInputProps;

export function AuthPasswordInput({
  id,
  label,
  error,
  compact,
  trailingLabel,
  ...props
}: AuthPasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const fieldId = id ?? props.name ?? "password";

  return (
    <AuthFieldShell
      id={fieldId}
      label={label}
      error={error}
      compact={compact}
      trailingLabel={trailingLabel}
    >
      <div className="relative">
        <input
          id={fieldId}
          type={visible ? "text" : "password"}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={cn(
            compact ? authInputCompactClass : authInputClass,
            borderClass(error),
            "pr-11",
          )}
          {...props}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#9a93a8] transition hover:bg-[#f6f2fc] hover:text-[#5b5568]"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? (
            <EyeOff className="h-3.5 w-3.5" strokeWidth={2} />
          ) : (
            <Eye className="h-3.5 w-3.5" strokeWidth={2} />
          )}
        </button>
      </div>
    </AuthFieldShell>
  );
}

type AuthSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "className"
> & {
  label?: string;
  error?: string;
  compact?: boolean;
  options: Array<{ value: string; label: string }>;
};

export function AuthSelect({
  id,
  label,
  error,
  compact,
  options,
  ...props
}: AuthSelectProps) {
  const fieldId = id ?? props.name ?? "select";
  const select = (
    <select
      id={fieldId}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${fieldId}-error` : undefined}
      className={cn(
        compact ? authInputCompactClass : authInputClass,
        borderClass(error),
        "appearance-none bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat pr-9",
      )}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239a93a8' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
      }}
      {...props}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );

  if (!label) return select;

  return (
    <AuthFieldShell id={fieldId} label={label} error={error} compact={compact}>
      {select}
    </AuthFieldShell>
  );
}

export function PasswordRulesList({
  rules,
  compact,
}: {
  rules: PasswordRule[];
  compact?: boolean;
}) {
  return (
    <ul
      className={cn(
        "grid gap-1 font-sans text-[#6e687b]",
        compact ? "mt-1.5 text-[10px]" : "mt-2 text-[11px]",
      )}
      aria-live="polite"
    >
      {rules.map((rule) => (
        <li key={rule.id} className="flex items-center gap-1.5">
          <span
            className={cn(
              "inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] font-bold",
              rule.ok
                ? "bg-[#dff7ea] text-[#1f8a56]"
                : "bg-[#f3f0f7] text-[#9a93a8]",
            )}
            aria-hidden
          >
            {rule.ok ? "✓" : "·"}
          </span>
          <span className={rule.ok ? "text-[#246c4b]" : undefined}>
            {rule.label}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function GoogleGlyph({ className }: { className?: string }) {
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
