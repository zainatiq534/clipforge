"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  adoptFirebaseAuthTime,
  clearAuthSession,
  getAuthSessionRemainingMs,
  hasLiveAuthSession,
  isAuthSessionPending,
  refreshAuthSessionCookie,
  SESSION_MAX_AGE_MS,
} from "@/lib/authSession";
import { softReplace } from "@/lib/softNavigate";

const AUTH_PAGES = new Set(["/login", "/signup", "/forgot-password"]);

/** Re-check often so sleep/HMR/long timers can't silently kill a live session. */
const SESSION_POLL_MS = 30_000;

/**
 * Keeps middleware cookie + 7-hour expiry in sync with Firebase.
 * Must not sign out a brand-new login while an older expire() is still in flight.
 */
export function AuthSessionSync() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    const auth = getFirebaseAuth();
    let pollTimer: number | null = null;
    let expireEpoch = 0;

    const clearPollTimer = () => {
      if (pollTimer != null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const expireNow = async () => {
      const myEpoch = ++expireEpoch;
      clearPollTimer();

      // Abort if a login started (or finished) after we decided to expire.
      if (hasLiveAuthSession()) return;

      clearAuthSession();
      try {
        await signOut(auth);
      } catch {
        /* ignore */
      }

      // A successful login may have happened while signOut was awaiting.
      if (myEpoch !== expireEpoch) return;
      if (hasLiveAuthSession() || auth.currentUser) return;

      const path = pathnameRef.current;
      if (
        path === "/dashboard" ||
        path.startsWith("/dashboard/") ||
        AUTH_PAGES.has(path)
      ) {
        softReplace(router, "/login");
      }
    };

    const ensureSession = async (user: User): Promise<boolean> => {
      if (refreshAuthSessionCookie()) return true;

      // localStorage/cookie missing — recover from Firebase authTime (login moment).
      try {
        const token = await user.getIdTokenResult();
        const authTimeMs = new Date(token.authTime).getTime();
        if (adoptFirebaseAuthTime(authTimeMs)) return true;

        // Signed in longer ago than the allowed window.
        if (
          Number.isFinite(authTimeMs) &&
          Date.now() - authTimeMs >= SESSION_MAX_AGE_MS
        ) {
          return false;
        }
      } catch {
        /* keep going — network blip shouldn't force logout if pending */
      }

      // Brand-new login still settling.
      if (isAuthSessionPending()) {
        refreshAuthSessionCookie();
        return true;
      }

      return false;
    };

    const armPoll = () => {
      clearPollTimer();
      const tick = () => {
        if (!auth.currentUser) {
          clearPollTimer();
          return;
        }
        const remaining = getAuthSessionRemainingMs();
        if (remaining <= 0) {
          void expireNow();
          return;
        }
        // Keep Max-Age / cookie value fresh while the tab stays open.
        refreshAuthSessionCookie();
      };
      tick();
      pollTimer = window.setInterval(tick, SESSION_POLL_MS);
    };

    const applyUser = (user: typeof auth.currentUser) => {
      if (!user) {
        clearPollTimer();
        // Never wipe a login that is mid-flight.
        if (!isAuthSessionPending() && !hasLiveAuthSession()) {
          clearAuthSession();
        }
        return;
      }

      void (async () => {
        const ok = await ensureSession(user);
        if (!ok) {
          void expireNow();
          return;
        }

        // Invalidate any in-flight expire from before this login.
        expireEpoch += 1;
        armPoll();

        // Signed-in users who land on `/` (e.g. cleared the URL bar) stay
        // in the app. LoginForm still owns post-login navigation.
        const path = pathnameRef.current;
        if (path === "/") {
          softReplace(router, "/dashboard");
        }
      })();
    };

    void (async () => {
      await auth.authStateReady();
      applyUser(auth.currentUser);
    })();

    const unsub = onAuthStateChanged(auth, (user) => {
      applyUser(user);
    });

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!auth.currentUser) return;
      void (async () => {
        const ok = await ensureSession(auth.currentUser!);
        if (!ok) void expireNow();
        else armPoll();
      })();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearPollTimer();
      unsub();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
