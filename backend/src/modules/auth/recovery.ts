import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { env } from "../../config/env.js";
import { mailer } from "../../config/mailer.js";
import { prisma } from "../../config/prisma.js";
import type { AccountRole } from "../../generated/prisma/enums.js";
import { ApiError } from "../../utils/errors.js";
import { staffPassword } from "./identity.js";

/**
 * Single-use password reset codes for every role. Patients paste the code in the app; pharmacies and
 * administrators follow a dashboard link that carries it in the URL fragment, which browsers never send
 * to a server, so it stays out of access logs.
 */
const RESET_MINUTES = 15;
const INVITE_MINUTES = 24 * 60;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000);

async function storeCode(role: AccountRole, id: string, resetHash: string, minutes: number, throttle: boolean) {
  const where = {
    id, isActive: true,
    // One recovery email a minute. A longer-lived invitation does not block recovery.
    ...(throttle ? { OR: [{ resetUntil: null }, { resetUntil: { lte: inMinutes(RESET_MINUTES - 1) } },
      { resetUntil: { gt: inMinutes(RESET_MINUTES + 1) } }] } : {}),
  };
  const data = { resetHash, resetUntil: inMinutes(minutes) };
  const { count } = role === "ADMIN" ? await prisma.adminUser.updateMany({ where, data })
    : role === "PHARMACY" ? await prisma.pharmacy.updateMany({ where, data })
      : await prisma.user.updateMany({ where: { ...where, passwordHash: { not: null } }, data });
  return count === 1;
}

async function dropCode(role: AccountRole, id: string, resetHash: string) {
  const where = { id, resetHash };
  const data = { resetHash: null, resetUntil: null };
  if (role === "ADMIN") await prisma.adminUser.updateMany({ where, data });
  else if (role === "PHARMACY") await prisma.pharmacy.updateMany({ where, data });
  else await prisma.user.updateMany({ where, data });
}

function dashboardLink(email: string, token: string) {
  const link = new URL("/reset-password", env.WEB_URL);
  link.hash = new URLSearchParams({ email, token }).toString();
  return link.href;
}

/** Stores a code and returns the pending email, or null when the account may not receive one now. */
async function issueCode(role: AccountRole, id: string, email: string, invite: boolean) {
  const token = randomBytes(24).toString("hex");
  const resetHash = digest(token);
  if (!await storeCode(role, id, resetHash, invite ? INVITE_MINUTES : RESET_MINUTES, !invite)) return null;
  const message = role === "PATIENT" ? {
    subject: "استعادة حساب Pharma Finder",
    text: "انسخ الرمز التالي في التطبيق خلال ١٥ دقيقة. لو ما طلبتش تغيير كلمة المرور تجاهل الرسالة.\n" + token,
  } : invite ? {
    subject: "حسابك في إدارة Pharma Finder",
    text: "افتح الرابط التالي خلال ٢٤ ساعة واختَر كلمة المرور بتاعتك.\n" + dashboardLink(email, token),
  } : {
    subject: "استعادة حساب Pharma Finder",
    text: "افتح الرابط التالي خلال ١٥ دقيقة واختَر كلمة مرور جديدة. لو ما طلبتش تغييرها تجاهل الرسالة.\n" + dashboardLink(email, token),
  };
  return async () => {
    try {
      const sent = await mailer?.sendMail({ from: env.MAIL_FROM, to: email, ...message });
      if (sent?.accepted.length) return true;
    } catch {
      // The caller reports the outcome. The code must not reach the logs through an SMTP error.
    }
    await dropCode(role, id, resetHash);
    return false;
  };
}

export async function prepareRecovery(email: string) {
  const match = await prisma.authIdentifier.findUnique({ where: { identifier: "email:" + email } });
  return match && issueCode(match.role, match.accountId, email, false);
}

/** Emails an administrator a link to choose their password. Returns whether the mail server accepted it. */
export async function inviteAdmin(id: string, email: string) {
  const send = await issueCode("ADMIN", id, email, true);
  return send ? send() : false;
}

export async function confirmRecovery(email: string, token: string, password: string) {
  const resetHash = digest(token);
  const match = await prisma.authIdentifier.findUnique({ where: { identifier: "email:" + email } });
  if (!match) throw ApiError.unauthorized("Invalid or expired code.");
  const { role, accountId: id } = match;
  const where = { id, resetHash, resetUntil: { gt: new Date() }, isActive: true };
  const valid = role === "ADMIN" ? await prisma.adminUser.count({ where })
    : role === "PHARMACY" ? await prisma.pharmacy.count({ where }) : await prisma.user.count({ where });
  if (!valid) throw ApiError.unauthorized("Invalid or expired code.");
  // Checked after the code so the stricter staff rule does not reveal which emails belong to staff.
  if (role !== "PATIENT") z.object({ password: staffPassword }).parse({ password });
  const data = { passwordHash: await bcrypt.hash(password, role === "ADMIN" ? 12 : 10), resetHash: null, resetUntil: null };
  await prisma.$transaction(async (tx) => {
    const { count } = role === "ADMIN" ? await tx.adminUser.updateMany({ where, data })
      // The emailed code proves ownership, so a forgotten temporary password is replaced as well.
      : role === "PHARMACY" ? await tx.pharmacy.updateMany({ where, data: { ...data, mustChangePassword: false } })
        : await tx.user.updateMany({ where, data });
    if (!count) throw ApiError.unauthorized("Invalid or expired code.");
    await tx.authSession.deleteMany({ where: { role, accountId: id } });
  });
}
