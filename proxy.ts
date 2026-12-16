import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next.js 16 renamed the middleware.js convention to proxy.js — same
// mechanics, new file/export name. This is where auth-session refresh
// and Lawyer Workspace route gating happen (see lib/supabase/middleware.ts).
export function proxy(request: NextRequest) {
  // A trailing backslash (/laws\ , sent as /laws%5C by some link shorteners
  // and copy-paste) used to reach the server as a module path and fail with
  // a 500. Send it to the clean address instead.
  const { pathname } = request.nextUrl;
  if (/(%5C|\\)+$/i.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/(%5C|\\)+$/i, "") || "/";
    return NextResponse.redirect(url, 308);
  }
  return updateSession(request);
}

// Runs only where it has work to do. It used to run on every request, so each
// crawler visit to a public page paid for a sign-in check with no one signed in.
// Next.js reads these as literals at build time: keep them written out.
//   1. routes that require signing in (PROTECTED_PREFIXES in lib/supabase/middleware.ts);
//   2. anyone holding a sign-in cookie, to refresh the session (the cookie is
//      split into .0/.1 parts when long);
//   3. addresses ending in a stray backslash, cleaned above.
export const config = {
  matcher: [
    "/workspace/:path*",
    "/admin/:path*",
    "/matters/:path*",
    "/quick-check/:path*",
    "/practical-law/:path*",
    "/alerts/:path*",
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
      has: [{ type: "cookie", key: "sb-damzdxcutawghksuzoan-auth-token" }],
    },
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
      has: [{ type: "cookie", key: "sb-damzdxcutawghksuzoan-auth-token.0" }],
    },
    "/(.*(?:%5C|%5c|\\\\))",
  ],
};
