import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Runs before a private page opens: visitors without a sign-in cookie go straight to /sign-in.
 * It only sees that a cookie exists, not that it is real, so every private page must still call
 * requireUser(). /sign-in is left out on purpose: with an old cookie, the two would redirect forever.
 */
export function proxy(request: NextRequest) {
  const cookie = getSessionCookie(request);
  if (!cookie) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      // /account and every page under it.
      source: "/account/:path*",
      // Real visits only, not links Next.js loads early. Redirecting those made the browser ask for
      // /account again and again after signing out.
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
