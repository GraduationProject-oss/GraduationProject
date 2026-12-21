import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";

/**
 * Prescription image storage (BE-05, DEC-04). Cloudinary stores each image as an `authenticated`
 * asset, so knowing its public ID is not enough to read it: reads get a signed delivery URL.
 * Without Cloudinary, development keeps the file on local disk and exposes no URL.
 */
const cloudinaryConfigured = () =>
  Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

export interface StoredImage {
  publicId: string;
  imageUrl: string | null;
  storage: "CLOUDINARY" | "LOCAL";
}

const sha1 = (value: string) => createHash("sha1").update(value).digest();

export async function storePrescription(file: { buffer: Buffer; mimetype: string; extension: string }): Promise<StoredImage | null> {
  if (cloudinaryConfigured()) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const params = { folder: "prescriptions", timestamp, type: "authenticated" };
    const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("&");
    const form = new FormData();
    for (const [key, value] of Object.entries(params)) form.set(key, value);
    form.set("api_key", env.CLOUDINARY_API_KEY);
    form.set("signature", sha1(toSign + env.CLOUDINARY_API_SECRET).toString("hex"));
    form.set("file", new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), `prescription.${file.extension}`);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST", body: form, signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const body = await res.json() as { public_id: string; format?: string };
    return { publicId: body.public_id, imageUrl: signedImageUrl(body.public_id, "CLOUDINARY"), storage: "CLOUDINARY" };
  }
  if (env.NODE_ENV === "production") return null;
  const name = `${randomUUID()}.${file.extension}`;
  await mkdir(env.UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(env.UPLOAD_DIR, name), file.buffer);
  return { publicId: `local/${name}`, imageUrl: null, storage: "LOCAL" };
}

export async function destroyImage(publicId: string, storage: string) {
  if (storage === "LOCAL" && /^local\/[a-f0-9-]{36}\.(png|jpg|jpeg|heic)$/.test(publicId)) {
    await rm(path.join(env.UPLOAD_DIR, publicId.slice(6)), { force: true });
    return;
  }
  if (storage !== "CLOUDINARY" || !cloudinaryConfigured()) throw Error("Storage unavailable");
  const params = { invalidate: "true", public_id: publicId, timestamp: String(Math.floor(Date.now()/1000)), type: "authenticated" };
  const signature = sha1(Object.entries(params).map(([k,v]) => k + "=" + v).join("&") + env.CLOUDINARY_API_SECRET).toString("hex");
  const response = await fetch("https://api.cloudinary.com/v1_1/" + env.CLOUDINARY_CLOUD_NAME + "/image/destroy", {
    method: "POST", signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ ...params, signature, api_key: env.CLOUDINARY_API_KEY }),
  });
  if (!response.ok || !["ok", "not found"].includes((await response.json() as {result:string}).result)) throw Error("Deletion failed");
}

/** A signed reference for an authorized reader. Local development files have no URL. */
export function signedImageUrl(publicId: string | null, storage: string = publicId?.startsWith("local/") ? "LOCAL" : "CLOUDINARY") {
  if (!publicId || storage !== "CLOUDINARY" || !cloudinaryConfigured()) return null;
  const signature = sha1(publicId + env.CLOUDINARY_API_SECRET).toString("base64url").slice(0, 8);
  return `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/authenticated/s--${signature}--/${publicId}`;
}
