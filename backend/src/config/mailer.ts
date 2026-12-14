import nodemailer from "nodemailer";
import { env } from "./env.js";

/** Shared SMTP transport (BE-04 credentials, BE-07 request emails). Null when SMTP is not configured. */
export const mailer = env.SMTP_HOST ? nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  requireTLS: env.NODE_ENV === "production" && env.SMTP_PORT !== 465,
  ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
  connectionTimeout: 8_000,
  greetingTimeout: 5_000,
  socketTimeout: 10_000,
}) : null;
