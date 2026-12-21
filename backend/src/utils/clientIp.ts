import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { Request } from "express";
import { ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env.js";

const sha = (value: string) => createHash("sha256").update(value).digest();

/**
 * Rate-limit key. Every dashboard request arrives from the Next.js server, so without this all pharmacies
 * would share one limit. The forwarded address counts only with the secret both services hold.
 */
export function clientKey(req: Request) {
  const forwarded = req.get("x-pf-client-ip");
  const trusted = env.WEB_PROXY_SECRET && forwarded && isIP(forwarded) &&
    timingSafeEqual(sha(req.get("x-pf-proxy-secret") ?? ""), sha(env.WEB_PROXY_SECRET));
  return ipKeyGenerator(trusted ? forwarded : req.ip ?? "unknown");
}
