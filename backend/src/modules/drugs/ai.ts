import { env } from "../../config/env.js";
import { ApiError } from "../../utils/errors.js";

/**
 * Client for the AI team's FastAPI service (AI-05). Backend owns the public contract; the service
 * contract below is what Backend sends and accepts:
 *
 *   POST {AI_SERVICE_URL}/correct   JSON { "drugName": string }
 *        -> { "suggestions": [ { "name": string, "score": number } ] }
 *   POST {AI_SERVICE_URL}/ocr       multipart field "image"
 *        -> { "text": string, "names": [ { "name": string, "score": number } ], "warning"?: string }
 *
 * Every failure or timeout becomes 503 AI_UNAVAILABLE so the client keeps manual entry available.
 */
export interface AiName {
  name: string;
  score: number;
}

function unavailable(kind: "correct" | "ocr") {
  return new ApiError(503, "AI_UNAVAILABLE", kind === "ocr"
    ? "Text extraction is unavailable. Enter the medication name manually."
    : "Name correction is unavailable. Enter the name manually.");
}

const names = (value: unknown): AiName[] => Array.isArray(value)
  ? value.flatMap((item) => {
    const name = typeof item?.name === "string" ? item.name : typeof item?.displayName === "string" ? item.displayName : null;
    const score = Number(item?.score);
    return name && Number.isFinite(score) ? [{ name, score: Math.max(0, Math.min(1, score)) }] : [];
  })
  : [];

async function call(kind: "correct" | "ocr", init: RequestInit) {
  let res: Response;
  try {
    const headers = new Headers(init.headers);
    if (env.AI_SERVICE_TOKEN) headers.set("Authorization", "Bearer " + env.AI_SERVICE_TOKEN);
    res = await fetch(`${env.AI_SERVICE_URL.replace(/\/$/, "")}/${kind}`, { ...init, headers, redirect: "error", signal: AbortSignal.timeout(env.AI_TIMEOUT_MS) });
  } catch {
    throw unavailable(kind);
  }
  if (!res.ok) throw unavailable(kind);
  try {
    const result = await res.json() as Record<string, unknown>;
    if (kind === "ocr" && typeof result.text !== "string") throw unavailable(kind);
    if (!Array.isArray(kind === "ocr" ? result.names ?? result.suggestions : result.suggestions)) throw unavailable(kind);
    return result;
  } catch {
    throw unavailable(kind);
  }
}

export async function correctName(drugName: string) {
  const body = await call("correct", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ drugName }),
  });
  return names(body.suggestions);
}

export async function extractText(file: { buffer: Buffer; mimetype: string; extension: string }) {
  const form = new FormData();
  form.set("image", new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), `prescription.${file.extension}`);
  const started = Date.now();
  const body = await call("ocr", { method: "POST", body: form });
  return {
    text: typeof body.text === "string" ? body.text : "",
    names: names(body.names ?? body.suggestions),
    warning: typeof body.warning === "string" ? body.warning : null,
    latencyMs: Date.now() - started,
  };
}
