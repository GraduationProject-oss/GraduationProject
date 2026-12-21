import { afterEach, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api/client";

afterEach(() => vi.unstubAllGlobals());

it("accepts a success without a JSON body", async () => {
  for (const response of [new Response("Accepted", { status: 202 }), new Response(null, { status: 204 })]) {
    vi.stubGlobal("fetch", async () => response);
    await expect(apiFetch("/api/auth/recovery", { method: "POST" })).resolves.toBeUndefined();
  }
  vi.stubGlobal("fetch", async () => Response.json({ id: 1 }));
  await expect(apiFetch("/api/auth/session")).resolves.toEqual({ id: 1 });
});
