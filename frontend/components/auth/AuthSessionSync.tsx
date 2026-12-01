"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { setAuthSessionCookie } from "@/lib/authSession";
import { softReplace } from "@/lib/softNavigate";

const AUTH_PAGES = new Set(["/login", "/signup", "/forgot-password"]);

/** Keeps the middleware session cookie aligned with Firebase Auth. */
export function AuthSessionSync() {
  const pathname = usePathname() || "/";
  const router = useRouter();

  useEffect(() => {
    const auth = getFirebaseAuth();

    void (async () => {
      await auth.authStateReady();
      const user = auth.currentUser;
      setAuthSessionCookie(Boolean(user));
      if (user && (AUTH_PAGES.has(pathname) || pathname === "/")) {
        softReplace(router, "/dashboard");
      }
    })();

    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthSessionCookie(Boolean(user));
      if (user && (AUTH_PAGES.has(pathname) || pathname === "/")) {
        softReplace(router, "/dashboard");
      }
    });

    return () => unsub();
  }, [pathname, router]);

  return null;
}
