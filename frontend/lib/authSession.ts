/** App session for middleware + forced logout after 7 hours from login. */

export const AUTH_COOKIE = "clipforge_auth";

/** Absolute session lifetime from login (not idle). */
export const SESSION_MAX_AGE_SEC = 60 * 60 * 7; // 7 hours
export const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SEC * 1000;

const SESSION_STARTED_KEY = "clipforge_session_started_at";
const SESSION_PENDING_KEY = "clipforge_session_pending";

function readStartedAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_STARTED_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeStartedAt(at: number) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SESSION_STARTED_KEY, String(at));
  } catch {
    /* private mode / quota */
  }
}

function clearStartedAt() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SESSION_STARTED_KEY);
  } catch {
    /* ignore */
  }
}

function readCookieRaw(): string | null {
  if (typeof document === "undefined") return null;
  return (
    document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${AUTH_COOKIE}=`))
      ?.slice(AUTH_COOKIE.length + 1) ?? null
  );
}

/** Parse `1.<expiresAtMs>` cookie → expiry epoch, or null. */
export function readAuthCookieExpiresAt(): number | null {
  const value = readCookieRaw();
  if (!value || value === "1" || !value.startsWith("1.")) return null;
  const expiresAt = Number(value.slice(2));
  if (!Number.isFinite(expiresAt) || expiresAt <= 0) return null;
  return expiresAt;
}

export function isAuthSessionPending(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(SESSION_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Call right before Firebase sign-in. Stops AuthSessionSync from treating the
 * brand-new Firebase user as an expired overnight session and signing out.
 */
export function markAuthSessionPending() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SESSION_PENDING_KEY, "1");
  } catch {
    /* ignore */
  }
}

function clearLoginPending() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(SESSION_PENDING_KEY);
  } catch {
    /* ignore */
  }
}

function getExpiresAtFromStarted(started: number): number {
  return started + SESSION_MAX_AGE_MS;
}

/** Absolute session end time (0 if unknown / expired). */
export function getAuthSessionExpiresAt(): number {
  const started = readStartedAt();
  if (started) {
    const fromStarted = getExpiresAtFromStarted(started);
    if (fromStarted > Date.now()) return fromStarted;
  }

  // Cookie is a backup if localStorage was cleared mid-session.
  const fromCookie = readAuthCookieExpiresAt();
  if (fromCookie && fromCookie > Date.now()) return fromCookie;

  return 0;
}

/** Remaining session time in ms (0 if expired / missing). */
export function getAuthSessionRemainingMs(): number {
  const expiresAt = getAuthSessionExpiresAt();
  if (!expiresAt) return 0;
  return Math.max(0, expiresAt - Date.now());
}

export function isAuthSessionExpired(): boolean {
  if (isAuthSessionPending()) return false;
  return getAuthSessionRemainingMs() <= 0;
}

/** True when a live 7-hour window exists (or login is in flight). */
export function hasLiveAuthSession(): boolean {
  if (isAuthSessionPending()) return true;
  return getAuthSessionRemainingMs() > 0;
}

/** Call on successful login / signup. Starts a fresh 7-hour window. */
export function startAuthSession(startedAtMs: number = Date.now()) {
  clearLoginPending();
  const started = Number.isFinite(startedAtMs) && startedAtMs > 0
    ? startedAtMs
    : Date.now();
  writeStartedAt(started);
  setAuthSessionCookie(true);
}

/** Call on logout or expiry. */
export function clearAuthSession() {
  clearLoginPending();
  clearStartedAt();
  setAuthSessionCookie(false);
}

/**
 * Keep cookie aligned with the live session window.
 * Returns false only when the session is truly dead (caller may sign out).
 */
export function refreshAuthSessionCookie(): boolean {
  if (isAuthSessionPending()) {
    startAuthSession();
    return true;
  }

  const started = readStartedAt();
  if (started && Date.now() < getExpiresAtFromStarted(started)) {
    setAuthSessionCookie(true);
    return true;
  }

  // Recover from a still-valid cookie (localStorage wiped / blocked).
  const cookieExpires = readAuthCookieExpiresAt();
  if (cookieExpires && cookieExpires > Date.now()) {
    writeStartedAt(cookieExpires - SESSION_MAX_AGE_MS);
    setAuthSessionCookie(true);
    return true;
  }

  return false;
}

/**
 * Adopt Firebase authTime as the session start when local markers are missing
 * but the user still authenticated within the 7-hour window.
 */
export function adoptFirebaseAuthTime(authTimeMs: number): boolean {
  if (!Number.isFinite(authTimeMs) || authTimeMs <= 0) return false;
  const expiresAt = authTimeMs + SESSION_MAX_AGE_MS;
  if (Date.now() >= expiresAt) return false;
  writeStartedAt(authTimeMs);
  setAuthSessionCookie(true);
  return true;
}

/**
 * Cookie value shape: `1.<expiresAtMs>` so middleware can reject overnight
 * sessions even before client JS runs. Legacy bare `1` is treated as expired.
 */
export function setAuthSessionCookie(active: boolean) {
  if (typeof document === "undefined") return;
  if (active) {
    let started = readStartedAt();
    if (!started) {
      const cookieExpires = readAuthCookieExpiresAt();
      started = cookieExpires
        ? cookieExpires - SESSION_MAX_AGE_MS
        : Date.now();
      writeStartedAt(started);
    }
    const expiresAt = getExpiresAtFromStarted(started);
    const remainingSec = Math.max(
      1,
      Math.min(
        SESSION_MAX_AGE_SEC,
        Math.ceil((expiresAt - Date.now()) / 1000),
      ),
    );
    document.cookie = `${AUTH_COOKIE}=1.${expiresAt}; Path=/; Max-Age=${remainingSec}; SameSite=Lax`;
  } else {
    document.cookie = `${AUTH_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

export function hasAuthSessionCookie(): boolean {
  return isAuthCookieValueValid(readCookieRaw());
}

export function isAuthCookieValueValid(
  value: string | null | undefined,
): boolean {
  if (!value) return false;
  if (value === "1") return false;
  if (!value.startsWith("1.")) return false;
  const expiresAt = Number(value.slice(2));
  if (!Number.isFinite(expiresAt) || expiresAt <= 0) return false;
  return Date.now() < expiresAt;
}
