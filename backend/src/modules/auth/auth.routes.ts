import { mailer } from "../../config/mailer.js";
import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { clientKey } from "../../utils/clientIp.js";
import { ApiError } from "../../utils/errors.js";
import { email, isUniqueError, password, phone, staffPassword, withUniqueIdentifiers } from "./identity.js";
import { confirmRecovery, prepareRecovery } from "./recovery.js";
import { assertActive, loadAccount, revokeRefresh, rotateSession, sessionUser, startSession } from "./sessions.js";

const name = z.string().trim().min(1).max(100);
const googleToken = z.string().min(1).max(10_000);
const platform = z.enum(["WEB", "ANDROID", "IOS"]);
type Platform = z.infer<typeof platform>;
const google = new OAuth2Client();
const loginSchema = z.object({
  email: email.nullish(),
  phone: phone.nullish(),
  password: z.string().min(1).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  remember: z.boolean().default(true),
}).refine((body) => Boolean(body.email) !== Boolean(body.phone), "Provide exactly one email or phone number.");
const registerSchema = z.object({
  fullName: name.optional(),
  email: email.nullish(),
  phone: phone.nullish(),
  password: password.nullish(),
  googleIdToken: googleToken.nullish(),
  platform: platform.optional(),
});
const refreshSchema = z.object({ refreshToken: z.string().min(1).max(128) });
const changePasswordSchema = z.object({
  password,
  currentPassword: z.string().max(72).optional(),
});
const dummyHash = bcrypt.hashSync("unused-password-for-unknown-accounts", 10);

export const authRouter = Router();
const authLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.NODE_ENV === "test" ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: clientKey,
  handler: (_req, _res, next) => next(new ApiError(429, "RATE_LIMITED", "Too many attempts. Try again later.")),
});
authRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

async function googleIdentity(idToken: string, source: Platform) {
  const audience = env[`GOOGLE_CLIENT_ID_${source}`];
  if (!audience) throw new ApiError(503, "INTERNAL_ERROR", "Google sign-in is unavailable for this platform.");
  const ticket = await google.verifyIdToken({ audience, idToken }).catch(() => {
    throw ApiError.unauthorized("Invalid Google credentials.");
  });
  const result = ticket.getPayload();
  if (!result?.sub || !result.email || !result.email_verified) throw ApiError.unauthorized("Invalid Google credentials.");
  return { googleSub: result.sub, email: email.parse(result.email), fullName: result.name?.trim().slice(0, 100) || result.email.slice(0, 100) };
}

async function signInWithGoogle(idToken: string, source: Platform, fullName?: string) {
  const identity = await googleIdentity(idToken, source);
  let user = await prisma.user.findUnique({ where: { googleSub: identity.googleSub } });
  if (!user) {
    try {
      user = await prisma.user.create({ data: { ...identity, fullName: fullName ?? identity.fullName } });
    } catch (error) {
      if (!isUniqueError(error)) throw error;
      user = await prisma.user.findUnique({ where: { googleSub: identity.googleSub } });
      if (!user) throw ApiError.conflict("DUPLICATE_IDENTIFIER", "An account already uses this email.");
    }
  }
  const account = await loadAccount("PATIENT", user.id);
  assertActive(account);
  return startSession(account);
}

authRouter.post("/register", authLimit, async (req, res) => {
  const body = registerSchema.parse(req.body);
  if (body.googleIdToken) {
    res.status(201).json(await signInWithGoogle(body.googleIdToken, body.platform ?? "WEB", body.fullName));
    return;
  }
  if (!body.fullName || !body.password || (!body.email && !body.phone)) {
    throw new ApiError(422, "VALIDATION_ERROR", "A name, password and either an email or a phone number are required.");
  }
  const passwordHash = await bcrypt.hash(body.password, 10);
  const patient = await withUniqueIdentifiers(body, () => prisma.user.create({
    data: { fullName: body.fullName!, email: body.email, phone: body.phone, passwordHash },
  }));
  const account = await loadAccount("PATIENT", patient.id);
  assertActive(account);
  res.status(201).json(await startSession(account));
});

/** Emails a single-use code. The answer never says whether the account exists. */
authRouter.post("/recovery", authLimit, async (req, res) => {
  const { email: address } = z.object({ email }).parse(req.body);
  if (!mailer) throw new ApiError(503, "INTERNAL_ERROR", "Email unavailable.");
  const send = await prepareRecovery(address);
  res.sendStatus(202);
  await send?.();
});

authRouter.post("/recovery/confirm", authLimit, async (req, res) => {
  const body = z.object({ email, token: z.string().regex(/^[a-f0-9]{48}$/), password }).parse(req.body);
  await confirmRecovery(body.email, body.token, body.password);
  res.sendStatus(204);
});

authRouter.post("/login", authLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const identifier = body.email ? `email:${body.email}` : `phone:${body.phone}`;
  const match = await prisma.authIdentifier.findUnique({ where: { identifier } });
  const account = match && await loadAccount(match.role, match.accountId);
  const valid = await bcrypt.compare(body.password, account?.passwordHash || dummyHash);
  if (!valid || !account?.passwordHash) throw ApiError.unauthorized("Incorrect sign-in details.");
  res.json(await startSession(account, body.remember));
});

authRouter.post("/google", authLimit, async (req, res) => {
  const body = z.object({ googleIdToken: googleToken, platform }).parse(req.body);
  res.json(await signInWithGoogle(body.googleIdToken, body.platform));
});

authRouter.post("/refresh", async (req, res) => {
  const { refreshToken } = refreshSchema.parse(req.body);
  res.json(await rotateSession(refreshToken));
});

authRouter.post("/logout", (req, res, next) => {
  if (req.body?.refreshToken) {
    const { refreshToken } = refreshSchema.parse(req.body);
    return revokeRefresh(refreshToken).then(() => { res.sendStatus(204); });
  }
  return authenticate(req, res, next);
}, async (req, res) => {
  await prisma.authSession.deleteMany({ where: { id: req.user!.sessionId } });
  res.sendStatus(204);
});

authRouter.get("/session", authenticate, async (req, res) => {
  const account = await loadAccount(req.user!.role, req.user!.id);
  assertActive(account);
  res.json(sessionUser(account));
});

/**
 * Replaces the caller's password. A pharmacy holding a temporary password sends only the new one;
 * everyone else also proves the current one. Other sessions for the account are revoked.
 */
authRouter.put("/password", authenticate, authLimit, async (req, res) => {
  const { role, id, sessionId } = req.user!;
  const body = changePasswordSchema.parse(req.body);
  if (role !== "PATIENT") z.object({ password: staffPassword }).parse(body);
  const account = await loadAccount(role, id);
  assertActive(account);
  const current = account.passwordHash;
  if (!current) throw ApiError.forbidden("This account signs in with Google.");
  const temporary = "mustChangePassword" in account && account.mustChangePassword;
  if (!temporary && !(body.currentPassword && await bcrypt.compare(body.currentPassword, current))) {
    throw new ApiError(422, "VALIDATION_ERROR", "The current password is incorrect.",
      [{ field: "currentPassword", message: "Incorrect password." }]);
  }
  if (await bcrypt.compare(body.password, current)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Choose a password different from the current password.",
      [{ field: "password", message: "Choose a different password." }]);
  }
  const passwordHash = await bcrypt.hash(body.password, role === "ADMIN" ? 12 : 10);
  await prisma.$transaction(async (tx) => {
    const where = { id, passwordHash: current, isActive: true };
    const data = { passwordHash, resetHash: null, resetUntil: null };
    const { count } = role === "ADMIN" ? await tx.adminUser.updateMany({ where, data })
      : role === "PHARMACY" ? await tx.pharmacy.updateMany({ where, data: { ...data, mustChangePassword: false } })
        : await tx.user.updateMany({ where, data });
    if (!count) throw ApiError.conflict("CONFLICT", "The password has changed. Sign in again.");
    await tx.authSession.deleteMany({ where: { accountId: id, role, id: { not: sessionId } } });
  });
  const updated = await loadAccount(role, id);
  assertActive(updated);
  res.json(sessionUser(updated));
});
