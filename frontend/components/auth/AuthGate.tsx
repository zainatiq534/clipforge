"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { setAuthSessionCookie } from "@/lib/authSession";
import { softReplace } from "@/lib/softNavigate";

type AuthGateProps = {
  children: ReactNode;
};

/**
 * Protects dashboard routes.
 * Waits for Firebase to restore a persisted session before redirecting —
 * avoids bouncing signed-in users to login/home on refresh.
 */
export function AuthGate({ children }: AuthGateProps) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  // If Firebase already restored a user, skip the "Checking session…" gate.
  const [ready, setReady] = useState(() =>
    Boolean(getFirebaseAuth().currentUser),
  );
  const [authed, setAuthed] = useState(() =>
    Boolean(getFirebaseAuth().currentUser),
  );
  const [showOverlay, setShowOverlay] = useState(false);

  pathnameRef.current = pathname;

  useEffect(() => {
    const auth = getFirebaseAuth();
    let cancelled = false;

    void (async () => {
      await auth.authStateReady();
      if (cancelled) return;
      const user = auth.currentUser;
      setAuthSessionCookie(Boolean(user));
      setAuthed(Boolean(user));
      setReady(true);
      if (!user) {
        const next = pathnameRef.current?.startsWith("/")
          ? pathnameRef.current
          : "/dashboard";
        softReplace(router, `/login?next=${encodeURIComponent(next)}`);
      }
    })();

    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthSessionCookie(Boolean(user));
      setAuthed(Boolean(user));
      setReady(true);
      if (!user) {
        softReplace(router, "/login");
      }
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
    const t = window.setTimeout(() => setShowOverlay(true), 80);
    return () => window.clearTimeout(t);
  }, [ready, authed]);

  return (
    <>
      {children}
      {(!ready || !authed) && showOverlay ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#f7f5fc]/75 font-sans text-sm text-[#6b7280] transition-opacity duration-150"
          style={{
            animation:
              "cf-page-enter 180ms cubic-bezier(0.16,1,0.3,1) both",
          }}
        >
          Checking session…
        </div>
      ) : null}
    </>
  );
}
