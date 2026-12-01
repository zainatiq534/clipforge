/** Lightweight session cookie for Next middleware redirects (UX only). */

export const AUTH_COOKIE = "clipforge_auth";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days — mirrors Firebase local persistence

export function setAuthSessionCookie(active: boolean) {
  if (typeof document === "undefined") return;
  if (active) {
    document.cookie = `${AUTH_COOKIE}=1; Path=/; Max-Age=${MAX_AGE_SEC}; SameSite=Lax`;
  } else {
    document.cookie = `${AUTH_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

export function hasAuthSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${AUTH_COOKIE}=1`));
}
