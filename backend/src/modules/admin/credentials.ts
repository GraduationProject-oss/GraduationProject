import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";
import { mailer as transport } from "../../config/mailer.js";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

export const credentialsTitle = "بيانات دخول Pharma Finder";

export async function newCredentials() {
  const password = randomBytes(18).toString("base64url");
  return { password, passwordHash: await bcrypt.hash(password, 10) };
}

export function queueCredentials(tx: Prisma.TransactionClient, pharmacyId: string) {
  return tx.notification.create({
    data: {
      recipientType: "PHARMACY", recipientId: pharmacyId, channel: "EMAIL",
      title: credentialsTitle, body: "إرسال بيانات دخول جديدة للصيدلية.",
    },
  });
}

export async function sendCredentials(
  pharmacy: { id: string; name: string; email: string },
  attempt: { id: string; createdAt: Date },
  password: string,
) {
  let status: "SENT" | "FAILED" = "FAILED";
  try {
    const result = await transport?.sendMail({
      from: env.MAIL_FROM,
      to: pharmacy.email,
      subject: credentialsTitle,
      text: `أهلًا ${pharmacy.name}\n\nتسجيل الدخول: ${new URL("/sign-in", env.WEB_URL)}\nالبريد الإلكتروني: ${pharmacy.email}\nكلمة المرور المؤقتة: ${password}\n\nغيّر كلمة المرور بعد أول تسجيل دخول.`,
    });
    if (result?.accepted.length) status = "SENT";
  } catch {
    // The delivery record carries the outcome without storing the temporary password or SMTP payload.
  }
  const sentAt = status === "SENT" ? new Date() : null;
  await prisma.$transaction([
    prisma.notification.update({ where: { id: attempt.id }, data: {
      status, attempts: 1, sentAt, body: status === "SENT" ? "قبل خادم البريد الرسالة." : "تعذّر إرسال بيانات الدخول.",
    } }),
    prisma.pharmacy.update({ where: { id: pharmacy.id }, data: { credentialsSentAt: sentAt } }),
  ]);
  return { channel: "EMAIL", status, attemptedAt: attempt.createdAt };
}
