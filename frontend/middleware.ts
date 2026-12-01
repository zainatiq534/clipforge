import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTH_COOKIE = "clipforge_auth";

const AUTH_PAGES = new Set([
  "/login",
  "/signup",
  "/forgot-password",
]);

/**
 * Session-aware redirects:
 * - Valid cookie → keep users in the app (dashboard), not marketing/auth pages
 * - No cookie on /dashboard → send to login with `next` return path
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const authed = request.cookies.get(AUTH_COOKIE)?.value === "1";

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
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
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
