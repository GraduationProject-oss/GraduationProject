import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, type Role } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";

const ownerTypes = { PATIENT: "USER", PHARMACY: "PHARMACY", ADMIN: "ADMIN" } as const satisfies Record<Role, string>;
const tokenBody = z.strictObject({
  token: z.string().trim().min(1).max(512),
  platform: z.enum(["WEB", "ANDROID", "IOS"]),
  userAgent: z.string().max(255).nullish(),
});

function serialize(row: { id: string; ownerType: string; ownerId: string; platform: string; lastSeenAt: Date; createdAt: Date }) {
  const { id, ownerType, ownerId, platform, lastSeenAt, createdAt } = row;
  return { id, ownerType, ownerId, platform, lastSeenAt, createdAt };
}

export const devicesRouter = Router();
devicesRouter.use(authenticate);

/**
 * POST /api/devices/tokens — registers or renews an FCM token (WEB-05, FL-03). A token belongs to
 * one device, so registering it again moves it to the current account instead of adding a row.
 */
devicesRouter.post("/tokens", async (req, res) => {
  const body = tokenBody.parse(req.body);
  const owner = { ownerType: ownerTypes[req.user!.role], ownerId: req.user!.id };
  const data = { ...owner, platform: body.platform, userAgent: body.userAgent ?? null, isActive: true, lastSeenAt: new Date() };
  const row = await prisma.deviceToken.upsert({
    where: { token: body.token }, update: data, create: { token: body.token, ...data },
  });
  res.status(201).json(serialize(row));
});

/** DELETE /api/devices/tokens/{token} — on sign-out or withdrawn permission. Only the owner may remove a token. */
devicesRouter.delete("/tokens/:token", async (req, res) => {
  const token = z.string().min(1).max(512).parse(req.params.token);
  const removed = await prisma.deviceToken.deleteMany({
    where: { token, ownerType: ownerTypes[req.user!.role], ownerId: req.user!.id },
  });
  if (!removed.count) throw ApiError.notFound();
  res.status(204).end();
});
