import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/config";
import type { AuthSession } from "@/lib/api/types";

const ACCESS = "pf_access";
const REFRESH = "pf_refresh";
const PERSIST = "pf_persist";
const ROLE = "pf_role";
const cookie = { httpOnly: true, sameSite: "strict", path: "/", secure: process.env.NODE_ENV === "production" } as const;
const noStore = { "Cache-Control": "no-store" };
const errorResponse = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: noStore });

function setSession(response: NextResponse, session: AuthSession, remember: boolean) {
  const options = { ...cookie, ...(remember ? { maxAge: session.refreshExpiresIn } : {}) };
  response.cookies.set(ACCESS, session.accessToken, options);
  response.cookies.set(REFRESH, session.refreshToken, options);
  response.cookies.set(ROLE, session.user.role, options);
  response.cookies.set(PERSIST, remember ? "yes" : "no", options);
  return response;
}

function clearSession(response: NextResponse) {
  for (const name of [ACCESS, REFRESH, ROLE, PERSIST]) response.cookies.set(name, "", { ...cookie, maxAge: 0 });
  return response;
}

async function handler(req: NextRequest, context: { params: Promise<{ segments: string[] }> }) {
  if (config.dataSource !== "api") return errorResponse(404, "NOT_FOUND", "Route not found.");
  const { segments } = await context.params;
  // FCM registration tokens (devices/tokens/{token}) also contain "_" and ":"; dots stay rejected.
  if (segments.some((part) => !/^[a-z0-9_:-]+$/i.test(part))) return errorResponse(404, "NOT_FOUND", "Route not found.");
  const path = segments.map(encodeURIComponent).join("/");
  const writing = req.method !== "GET";
  if (writing && req.headers.get("origin") !== (process.env.WEB_ORIGIN || req.nextUrl.origin)) {
    return errorResponse(403, "FORBIDDEN", "Request origin does not match this dashboard.");
  }
  const login = req.method === "POST" && path === "auth/login";
  const refresh = req.method === "POST" && path === "auth/refresh";
  const logout = req.method === "POST" && path === "auth/logout";
  // Password recovery works signed out and never sends this browser's session.
  const recovery = req.method === "POST" && (path === "auth/recovery" || path === "auth/recovery/confirm");
  if (segments[0] === "auth" && !login && !recovery && !refresh && !logout &&
      path !== "auth/session" && path !== "auth/password") {
    return errorResponse(404, "NOT_FOUND", "Route not found.");
  }
  const accessToken = req.cookies.get(ACCESS)?.value;
  const refreshToken = req.cookies.get(REFRESH)?.value;
  if (!login && !recovery && (!accessToken || !refreshToken)) {
    return logout ? clearSession(new NextResponse(null, { status: 204, headers: noStore }))
      : errorResponse(401, "UNAUTHORIZED", "Sign in to continue.");
  }

  const headers = new Headers({ "Accept-Language": "ar-EG" });
  if (accessToken && !login && !recovery) headers.set("Authorization", `Bearer ${accessToken}`);
  // Lets the API rate-limit each visitor instead of this server. The host must set x-real-ip itself, as Vercel does.
  const clientIp = req.headers.get("x-real-ip");
  if (process.env.WEB_PROXY_SECRET && clientIp) {
    headers.set("X-Pf-Client-Ip", clientIp);
    headers.set("X-Pf-Proxy-Secret", process.env.WEB_PROXY_SECRET);
  }
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  let body = writing ? await req.text() : undefined;
  let remember = req.cookies.get(PERSIST)?.value === "yes";
  if (login) {
    try {
      const input = JSON.parse(body ?? "");
      remember = input?.remember === true;
      body = JSON.stringify({ ...input, remember });
    } catch {
      return errorResponse(400, "VALIDATION_ERROR", "Invalid sign-in request.");
    }
  }
  if (refresh || logout) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify({ refreshToken });
  }

  const upstream = process.env.API_URL ?? config.apiUrl;
  let response: Response;
  try {
    response = await fetch(`${upstream.replace(/\/$/, "")}/api/${path}${req.nextUrl.search}`, {
      method: req.method, headers, body, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(35_000),
    });
  } catch {
    return errorResponse(502, "INTERNAL_ERROR", "تعذّر الاتصال بالخادم.");
  }
  if (response.ok && (login || refresh)) {
    const session: AuthSession = await response.json();
    if (login && session.user.role === "PATIENT") {
      await fetch(`${upstream.replace(/\/$/, "")}/api/auth/logout`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }), signal: AbortSignal.timeout(5000),
      }).catch(() => undefined);
      return errorResponse(403, "FORBIDDEN", "لوحة الويب مخصّصة للصيدليات والإدارة.");
    }
    return setSession(NextResponse.json(session.user, { headers: noStore }), session, remember);
  }
  const outgoing = new Headers(noStore);
  for (const header of ["content-type", "content-disposition", "retry-after", "x-request-id"]) {
    const value = response.headers.get(header);
    if (value) outgoing.set(header, value);
  }
  const result = new NextResponse(response.body, { status: response.status, headers: outgoing });
  return logout && response.ok ? clearSession(result) : result;
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
