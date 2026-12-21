import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.string().default("info"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3001")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),
  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_EXPIRES_IN: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_EXPIRES_IN: z.coerce.number().int().positive().default(2_592_000),
  // Shared with the web server so rate limits count each dashboard visitor separately. Empty disables it.
  WEB_PROXY_SECRET: z.string().default("").refine((v) => !v || v.length >= 32, "Use at least 32 characters."),
  // Reverse proxies in front of the API, used to read the caller's address.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  AI_SERVICE_TOKEN: z.string().default(""),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  GOOGLE_CLIENT_ID_WEB: z.string().default(""),
  GOOGLE_CLIENT_ID_ANDROID: z.string().default(""),
  GOOGLE_CLIENT_ID_IOS: z.string().default(""),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  MAIL_FROM: z.string().default("Pharma Finder <no-reply@pharma-finder.local>"),
  WEB_URL: z.url().default("http://localhost:3001"),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  // Development fallback for prescription images when Cloudinary is not configured. Never used in production.
  UNUSED_UPLOAD_HOURS: z.coerce.number().int().min(0).max(87600).default(0),
  CLOSED_UPLOAD_DAYS: z.coerce.number().int().min(0).max(3650).default(0),
  UPLOAD_DIR: z.string().default("storage/prescriptions"),
  FCM_SERVICE_ACCOUNT_PATH: z.string().default(""),
  // How often failed Push or email deliveries are retried, in seconds. 0 disables the background job.
  DELIVERY_RETRY_SECONDS: z.coerce.number().int().min(0).default(60),
  // How often passed response, reservation and pending deadlines are applied, in seconds. 0 disables the job (BE-08, BE-10).
  EXPIRY_SWEEP_SECONDS: z.coerce.number().int().min(0).default(30),
});

// Hosting dashboards store a skipped value as an empty string. Treat it as unset so defaults apply.
const parsed = schema.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== "")));
if (!parsed.success) {
  console.error("Invalid environment configuration:", z.treeifyError(parsed.error));
  process.exit(1);
}

const settings = parsed.data;
if (settings.NODE_ENV === "production") {
  if (settings.JWT_ACCESS_SECRET === settings.JWT_REFRESH_SECRET ||
    [settings.JWT_ACCESS_SECRET, settings.JWT_REFRESH_SECRET].some(v => v.length < 32 || v.startsWith("change-me"))) {
    throw Error("Set distinct JWT secrets of at least 32 characters.");
  }
  const origin = new URL(settings.WEB_URL);
  if (origin.protocol !== "https:" || !settings.CORS_ORIGINS.includes(origin.origin) ||
      settings.CORS_ORIGINS.some(v => !v.startsWith("https://") || new URL(v).origin !== v)) {
    throw Error("Set WEB_URL and matching HTTPS CORS_ORIGINS.");
  }
}
export const env = settings;
