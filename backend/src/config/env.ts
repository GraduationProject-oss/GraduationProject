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
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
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
  UPLOAD_DIR: z.string().default("storage/prescriptions"),
  FCM_SERVICE_ACCOUNT_PATH: z.string().default(""),
  // How often failed Push or email deliveries are retried, in seconds. 0 disables the background job.
  DELIVERY_RETRY_SECONDS: z.coerce.number().int().min(0).default(60),
  // How often passed response, reservation and pending deadlines are applied, in seconds. 0 disables the job (BE-08, BE-10).
  EXPIRY_SWEEP_SECONDS: z.coerce.number().int().min(0).default(30),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
