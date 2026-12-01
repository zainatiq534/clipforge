/** Shared auth validation — identical rules in development and production. */

export const PASSWORD_MIN_LENGTH = 8;

/** At least one uppercase letter. */
const UPPERCASE_RE = /[A-Z]/;

/** At least one special character. */
const SPECIAL_RE = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FieldErrors = Record<string, string>;

export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) return "Email is required.";
  if (!EMAIL_RE.test(value)) return "Please enter a valid email address.";
  if (value.length > 254) return "Email is too long.";
  return null;
}

export type PasswordRuleId = "length" | "uppercase" | "special";

export type PasswordRule = {
  id: PasswordRuleId;
  label: string;
  ok: boolean;
};

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    {
      id: "length",
      label: `At least ${PASSWORD_MIN_LENGTH} characters`,
      ok: password.length >= PASSWORD_MIN_LENGTH,
    },
    {
      id: "uppercase",
      label: "At least 1 uppercase letter",
      ok: UPPERCASE_RE.test(password),
    },
    {
      id: "special",
      label: "At least 1 special character",
      ok: SPECIAL_RE.test(password),
    },
  ];
}

export function validatePassword(password: string): string | null {
  if (!password) return "Password is required.";
  const failed = getPasswordRules(password).find((rule) => !rule.ok);
  if (!failed) return null;
  if (failed.id === "length") {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (failed.id === "uppercase") {
    return "Password must include at least 1 uppercase letter.";
  }
  return "Password must include at least 1 special character (!@#$…).";
}

export function validatePasswordConfirm(
  password: string,
  confirm: string,
): string | null {
  if (!confirm) return "Please confirm your password.";
  if (password !== confirm) return "Passwords do not match.";
  return null;
}

export function validateName(value: string, label: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (trimmed.length > 40) return `${label} is too long.`;
  if (!/^[a-zA-Z][a-zA-Z\s'-]*$/.test(trimmed)) {
    return `${label} can only contain letters.`;
  }
  return null;
}

export function validatePhoneDigits(digits: string): string | null {
  if (!digits) return "Phone number is required.";
  if (digits.length < 7 || digits.length > 15) {
    return "Enter a valid phone number (7–15 digits).";
  }
  return null;
}

export function passwordMeetsPolicy(password: string): boolean {
  return getPasswordRules(password).every((rule) => rule.ok);
}
