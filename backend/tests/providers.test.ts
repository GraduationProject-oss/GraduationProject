import { afterEach, expect, it, vi } from "vitest";

vi.hoisted(() => {
  Object.assign(process.env, {
    CLOUDINARY_CLOUD_NAME:"fixture", CLOUDINARY_API_KEY:"fixture", CLOUDINARY_API_SECRET:"fixture",
    AI_SERVICE_URL:"http://127.0.0.1:39229", AI_SERVICE_TOKEN:"test-only",
  });
});
import { storePrescription, destroyImage } from "../src/modules/drugs/storage.js";
import { correctName } from "../src/modules/drugs/ai.js";

afterEach(() => { vi.unstubAllGlobals(); });

it("uses authenticated assets and retries a failed destroy idempotently", async () => {
  const upload = {public_id:"prescriptions/fixture"};
  const send = vi.fn()
    .mockResolvedValueOnce(Response.json(upload))
    .mockResolvedValueOnce(new Response(null, {status:503}))
    .mockResolvedValueOnce(Response.json({result:"not found"}));
  vi.stubGlobal("fetch",send);
  const asset = await storePrescription({ buffer:Buffer.from("test"), mimetype:"image/png", extension:"png" });
  expect(asset?.imageUrl).toContain("/image/authenticated/s--");
  expect(send.mock.calls[0][1].body.get("type")).toBe("authenticated");
  await expect(destroyImage(upload.public_id,"CLOUDINARY")).rejects.toThrow();
  await destroyImage(upload.public_id,"CLOUDINARY");
  expect(send.mock.calls[2][1].body.get("invalidate")).toBe("true");
  expect(send.mock.calls[2][1].body.get("public_id")).toBe(upload.public_id);
});

it("sends the private AI credential only to the configured service and rejects malformed replies", async () => {
  const send = vi.fn().mockResolvedValue(Response.json({unexpected:true}));
  vi.stubGlobal("fetch",send);
  await expect(correctName("fixture")).rejects.toMatchObject({code:"AI_UNAVAILABLE"});
  expect(send.mock.calls[0][1].headers.get("Authorization")).toBe("Bearer test-only");
  expect(send.mock.calls[0][1].redirect).toBe("error");
});
