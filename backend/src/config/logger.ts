import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  redact: ["req.url", "req.query", "req.params", "req.rawHeaders", "req.headers.authorization", "req.headers.cookie", 'req.headers["x-pf-proxy-secret"]', 'res.headers["set-cookie"]'],
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  transport: env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
});
