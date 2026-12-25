import { NextResponse, type NextRequest } from "next/server";
import { config as appConfig } from "@/lib/config";

/**
 * Role-based routing based on the routing hint for the configured data source:
 *   no session         -> /sign-in
 *   wrong role         -> /access-denied
 *   signed-in on "/"   -> that role's dashboard
 * Real authorization is enforced by the API on every call.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = request.cookies.get(appConfig.dataSource === "mock" ? "pf_mock_role" : "pf_role")?.value;

  if (pathname === "/") {
    const target = role === "ADMIN" ? "/admin" : role === "PHARMACY" ? "/pharmacy/inbox" : role === "PATIENT" ? "/account" : "/sign-in";
    return NextResponse.redirect(new URL(target, request.url));
  }

  const required = pathname.startsWith("/admin") ? "ADMIN" : pathname === "/account" ? "PATIENT" : "PHARMACY";

  if (!role) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (role !== required) return NextResponse.redirect(new URL("/access-denied", request.url));

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/account", "/admin/:path*", "/pharmacy/:path*", "/first-sign-in", "/first-setup"],
};
