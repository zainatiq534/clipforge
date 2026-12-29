"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  adoptFirebaseAuthTime,
  clearAuthSession,
  hasLiveAuthSession,
  isAuthSessionPending,
  refreshAuthSessionCookie,
  SESSION_MAX_AGE_MS,
} from "@/lib/authSession";
import { softReplace } from "@/lib/softNavigate";

type AuthGateProps = {
  children: ReactNode;
};

function sessionLooksValid() {
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  return hasLiveAuthSession();
}

/**
 * Protects dashboard routes without fighting a concurrent login.
 */
export function AuthGate({ children }: AuthGateProps) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const initialOk = typeof window !== "undefined" && sessionLooksValid();
  const [ready, setReady] = useState(initialOk);
  const [authed, setAuthed] = useState(initialOk);
  const [showOverlay, setShowOverlay] = useState(false);

  pathnameRef.current = pathname;

  useEffect(() => {
    const auth = getFirebaseAuth();
    let cancelled = false;
    let rejectEpoch = 0;

    const rejectSession = async () => {
      const myEpoch = ++rejectEpoch;
      if (isAuthSessionPending() || hasLiveAuthSession()) return;

      clearAuthSession();
      try {
        await signOut(auth);
      } catch {
        /* ignore */
      }
      if (cancelled || myEpoch !== rejectEpoch) return;
      if (hasLiveAuthSession() || auth.currentUser) return;

      setAuthed(false);
      setReady(true);
      const next = pathnameRef.current?.startsWith("/")
        ? pathnameRef.current
        : "/dashboard";
      softReplace(router, `/login?next=${encodeURIComponent(next)}`);
    };

    const acceptSession = async (user: NonNullable<typeof auth.currentUser>) => {
      if (cancelled) return;
      if (refreshAuthSessionCookie()) {
        rejectEpoch += 1;
        setAuthed(true);
        setReady(true);
        return;
      }

      try {
        const token = await user.getIdTokenResult();
        const authTimeMs = new Date(token.authTime).getTime();
        if (adoptFirebaseAuthTime(authTimeMs)) {
          if (cancelled) return;
          rejectEpoch += 1;
          setAuthed(true);
          setReady(true);
          return;
        }
        if (
          Number.isFinite(authTimeMs) &&
          Date.now() - authTimeMs < SESSION_MAX_AGE_MS &&
          isAuthSessionPending()
        ) {
          return;
        }
      } catch {
        if (isAuthSessionPending() || hasLiveAuthSession()) return;
      }

      void rejectSession();
    };

    void (async () => {
      await auth.authStateReady();
      if (cancelled) return;
      const user = auth.currentUser;
      if (!user) {
        if (isAuthSessionPending()) return;
        clearAuthSession();
        setAuthed(false);
        setReady(true);
        const next = pathnameRef.current?.startsWith("/")
          ? pathnameRef.current
          : "/dashboard";
        softReplace(router, `/login?next=${encodeURIComponent(next)}`);
        return;
      }
      await acceptSession(user);
    })();

    const unsub = onAuthStateChanged(auth, (user) => {
      if (cancelled) return;
      if (!user) {
        if (isAuthSessionPending() || hasLiveAuthSession()) return;
        clearAuthSession();
        setAuthed(false);
        setReady(true);
        softReplace(router, "/login");
        return;
      }
      void acceptSession(user);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [router]);

  useEffect(() => {
    if (ready && authed) {
      setShowOverlay(false);
      return;
    }
    if (ready && !authed) {
      setShowOverlay(true);
      return;
    }
    const t = window.setTimeout(() => setShowOverlay(true), 120);
    return () => window.clearTimeout(t);
  }, [ready, authed]);

  return (
    <>
      {children}
      {(!ready || !authed) && showOverlay ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#f7f5fc]/75 font-sans text-sm text-[#6b7280]">
          Checking session…
        </div>
      ) : null}
    </>
  );
}
