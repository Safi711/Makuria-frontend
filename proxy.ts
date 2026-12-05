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

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
