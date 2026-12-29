/** Post-auth destination for homepage Upgrade CTAs. */
export const DASHBOARD_UPGRADE_PATH = "/dashboard/settings?tab=storage";

/** Default destination after hero “Start / Upload” auth. */
export const DASHBOARD_UPLOAD_PATH = "/dashboard/upload";

const HAS_ACCOUNT_KEY = "clipforge_has_account";

/**
 * Only allow same-origin relative paths (blocks open redirects).
 */
export function safeNextPath(
  raw: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!raw) return fallback;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
  if (decoded.includes("://")) return fallback;
  return decoded;
}

/** Build /login or /signup with an optional `next` return path. */
export function authHref(
  mode: "login" | "signup",
  next?: string | null,
): string {
  const path = mode === "signup" ? "/signup" : "/login";
  if (!next) return path;
  const safe = safeNextPath(next, "");
  if (!safe) return path;
  return `${path}?next=${encodeURIComponent(safe)}`;
}

/** Mark that this browser has created / signed into an account before. */
export function markHasAccount() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HAS_ACCOUNT_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function hasAccountOnDevice(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(HAS_ACCOUNT_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Stable default for SSR / first client paint (avoids hydration mismatch).
 * Client hooks should upgrade via `marketingAuthHref` after mount.
 */
export function marketingAuthHrefSSR(
  next: string = DASHBOARD_UPLOAD_PATH,
): string {
  return authHref("signup", next);
}

/**
 * Marketing CTAs: new visitors → signup, returning → login.
 * Pass `next` so post-auth lands on upload/dashboard.
 * Browser-only — do not use as useState() initial value.
 */
export function marketingAuthHref(next: string = DASHBOARD_UPLOAD_PATH): string {
  return authHref(hasAccountOnDevice() ? "login" : "signup", next);
}
