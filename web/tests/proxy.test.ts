import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const origin = "http://localhost:3001";
const upstream = vi.fn<typeof fetch>();
type Handler = typeof import("@/app/api/backend/[...segments]/route");
let route: Handler;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_DATA_SOURCE", "api");
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubEnv("WEB_ORIGIN", origin);
  vi.stubEnv("WEB_PROXY_SECRET", "s".repeat(32));
  vi.stubGlobal("fetch", upstream);
  upstream.mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
  route = await import("@/app/api/backend/[...segments]/route");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function call(method: "GET" | "POST", path: string, { headers = {}, body }: { headers?: Record<string, string>; body?: object } = {}) {
  const request = new NextRequest(`${origin}/api/backend/${path}`, {
    method, headers: { origin, ...headers }, body: body && JSON.stringify(body),
  });
  return route[method](request, { params: Promise.resolve({ segments: path.split("/") }) });
}
const sent = () => new Headers(upstream.mock.calls[0]![1]!.headers);
const session = { cookie: "pf_access=access; pf_refresh=refresh" };

it("sends recovery signed out and without the browser's session", async () => {
  expect((await call("POST", "auth/recovery", { body: { email: "a@example.test" } })).status).toBe(204);
  await call("POST", "auth/recovery", { headers: session, body: {} });
  expect(new Headers(upstream.mock.calls[1]![1]!.headers).has("authorization")).toBe(false);
});

it("rejects other origins, unknown auth routes and signed-out reads", async () => {
  expect((await call("POST", "auth/recovery", { headers: { origin: "https://evil.example" }, body: {} })).status).toBe(403);
  expect((await call("POST", "auth/unknown", { headers: session, body: {} })).status).toBe(404);
  expect((await call("POST", "auth/register", { headers: { origin: "https://evil.example" }, body: {} })).status).toBe(403);
  expect((await call("GET", "admin/users")).status).toBe(401);
  expect(upstream).not.toHaveBeenCalled();
});

it.each(["register", "login"])("starts a patient session through %s without exposing tokens", async action => {
  const user = { id: "patient", role: "PATIENT" };
  const status = action === "register" ? 201 : 200;
  upstream.mockResolvedValueOnce(Response.json({ user, accessToken: "secret", refreshToken: "refresh" }, { status }));
  const response = await call("POST", "auth/" + action, { body: { fullName: "Test", phone: "01000000000", password: "password" } });
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual(user);
  expect(response.cookies.get("pf_role")?.value).toBe("PATIENT");
  expect(response.cookies.get("pf_refresh")?.httpOnly).toBe(true);
  expect(sent().has("authorization")).toBe(false);
});

it("forwards the visitor address with the shared secret and ignores a client-supplied one", async () => {
  await call("GET", "admin/users", { headers: { ...session, "x-real-ip": "198.51.100.7", "x-pf-client-ip": "192.0.2.1" } });
  expect(sent().get("authorization")).toBe("Bearer access");
  expect(sent().get("x-pf-client-ip")).toBe("198.51.100.7");
  expect(sent().get("x-pf-proxy-secret")).toBe("s".repeat(32));
});

it("keeps tokens in HTTP-only cookies and out of the sign-in response", async () => {
  upstream.mockResolvedValueOnce(Response.json({
    accessToken: "secret-access", refreshToken: "secret-refresh", expiresIn: 900, refreshExpiresIn: 1000, tokenType: "Bearer",
    user: { id: "1", role: "ADMIN", fullName: "Admin" },
  }));
  const response = await call("POST", "auth/login", { body: { email: "a@example.test", password: "x", remember: true } });
  expect(await response.text()).not.toContain("secret-");
  const cookies = response.headers.getSetCookie();
  expect(cookies.find((cookie) => cookie.startsWith("pf_access="))).toMatch(/HttpOnly/i);
});
