import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: send visitors without a session cookie to sign-in
 * before rendering the dashboard. The real check happens in requireUser(),
 * which validates the session against the database on every request.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("hl_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
