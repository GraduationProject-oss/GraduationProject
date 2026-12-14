import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  transport: env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
});
