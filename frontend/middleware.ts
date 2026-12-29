import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTH_COOKIE = "clipforge_auth";

const AUTH_PAGES = new Set([
  "/login",
  "/signup",
  "/forgot-password",
]);

/** Cookie is `1.<expiresAtMs>` — max 7 hours from login. Legacy `1` is invalid. */
function isSessionCookieValid(value: string | undefined): boolean {
  if (!value) return false;
  if (value === "1") return false;
  if (!value.startsWith("1.")) return false;
  const expiresAt = Number(value.slice(2));
  if (!Number.isFinite(expiresAt) || expiresAt <= 0) return false;
  return Date.now() < expiresAt;
}

/**
 * Session-aware redirects:
 * - Valid cookie on `/` or auth pages → dashboard (stay in the app)
 * - Other marketing pages stay reachable while signed in
 * - No / expired cookie on /dashboard → send to login with `next` return path
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const cookieValue = request.cookies.get(AUTH_COOKIE)?.value;
  const authed = isSessionCookieValid(cookieValue);

  // Drop stale cookies so the next response doesn't keep a dead session.
  const clearStaleCookie = (res: NextResponse) => {
    if (cookieValue && !authed) {
      res.cookies.set(AUTH_COOKIE, "", { path: "/", maxAge: 0 });
    }
    return res;
  };

  if (authed) {
    if (AUTH_PAGES.has(pathname) || pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return clearStaleCookie(NextResponse.redirect(url));
  }

  return clearStaleCookie(NextResponse.next());
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/signup",
    "/forgot-password",
    "/dashboard",
    "/dashboard/:path*",
  ],
};
