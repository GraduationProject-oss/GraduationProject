import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { email, location, pairedLocation, phone, withUniqueIdentifiers } from "../auth/identity.js";

const profile = {
  id: true, fullName: true, email: true, phone: true, latitude: true, longitude: true,
  locale: true, timezone: true, createdAt: true,
} as const;
const update = z.strictObject({
  fullName: z.string().trim().min(1).max(100).optional(),
  email: email.nullish(),
  phone: phone.nullish(),
  locale: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/).optional(),
  ...location,
}).refine(pairedLocation, { path: ["latitude"], message: "Provide both coordinates." })
  .refine((body) => (body.latitude === undefined) === (body.longitude === undefined), {
    path: ["latitude"], message: "Update or clear both coordinates together.",
  });

function serialize(user: Awaited<ReturnType<typeof readProfile>>) {
  return { ...user, latitude: user.latitude?.toNumber() ?? null, longitude: user.longitude?.toNumber() ?? null };
}

function readProfile(id: string) {
  return prisma.user.findUniqueOrThrow({ where: { id }, select: profile });
}

export const usersRouter = Router();
usersRouter.use(authenticate, requireRole("PATIENT"));
usersRouter.get("/profile", async (req, res) => {
  res.json(serialize(await readProfile(req.user!.id)));
});
usersRouter.put("/profile", async (req, res) => {
  const body = update.parse(req.body);
  const id = req.user!.id;
  const updated = await withUniqueIdentifiers(body, () => prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`;
    const { email: currentEmail, phone: currentPhone, googleSub } = await tx.user.findUniqueOrThrow({ where: { id } });
    if (!(body.email === undefined ? currentEmail : body.email) &&
        !(body.phone === undefined ? currentPhone : body.phone) && !googleSub) {
      throw new ApiError(422, "VALIDATION_ERROR", "Keep at least one sign-in identifier.");
    }
    return tx.user.update({ where: { id }, data: { ...body, ...(body.email !== undefined && body.email !== currentEmail && {resetHash:null, resetUntil:null}) }, select: profile });
  }));
  res.json(serialize(updated));
});
