/** Post-auth destination for homepage Upgrade CTAs. */
export const DASHBOARD_UPGRADE_PATH = "/dashboard/settings?tab=storage";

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
