import { NextResponse, type NextRequest } from "next/server";

/**
 * Role-based routing (WEB-01). Reads the non-secret `pf_role` hint set at sign-in:
 *   no session         -> /sign-in
 *   wrong role         -> /access-denied
 *   signed-in on "/"   -> that role's dashboard
 * Real authorization is enforced by the API on every call.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = request.cookies.get("pf_role")?.value;

  if (pathname === "/") {
    const target = role === "ADMIN" ? "/admin" : role === "PHARMACY" ? "/pharmacy/inbox" : "/sign-in";
    return NextResponse.redirect(new URL(target, request.url));
  }

  const required = pathname.startsWith("/admin") ? "ADMIN" : pathname.startsWith("/pharmacy") ? "PHARMACY" : null;
  if (!required) return NextResponse.next();

  if (!role) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (role !== required) return NextResponse.redirect(new URL("/access-denied", request.url));

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/admin/:path*", "/pharmacy/:path*"],
};
