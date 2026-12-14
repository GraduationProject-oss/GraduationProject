import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requirePermanentPassword, requireRole } from "../../middleware/auth.js";
import { location, pairedLocation, phone, withUniqueIdentifiers } from "../auth/identity.js";
import type { Prisma } from "../../generated/prisma/client.js";

export const profileFields = {
  name: z.string().trim().min(1).max(255),
  phone,
  whatsapp: phone.nullish(),
  managerName: z.string().trim().max(100).nullable().optional(),
  address: z.string().trim().min(1).max(500).nullable().optional(),
  ...location,
};

const hour = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullish();
const days = z.array(z.strictObject({
  dayOfWeek: z.number().int().min(0).max(6),
  isClosed: z.boolean(),
  openingTime: hour,
  closingTime: hour,
  closesNextDay: z.boolean().default(false),
})).length(7).superRefine((schedule, ctx) => {
  const seen = new Set<number>();
  for (const [index, day] of schedule.entries()) {
    if (seen.has(day.dayOfWeek)) {
      ctx.addIssue({ code: "custom", path: [index, "dayOfWeek"], message: "Each day must appear once." });
    }
    seen.add(day.dayOfWeek);
    if (day.isClosed) continue;
    if (!day.openingTime) {
      ctx.addIssue({ code: "custom", path: [index, "openingTime"], message: "Opening time is required." });
    }
    if (!day.closingTime || (day.openingTime && (day.closesNextDay
      ? day.closingTime > day.openingTime : day.closingTime <= day.openingTime))) {
      ctx.addIssue({ code: "custom", path: [index, "closingTime"], message: "Set closing time after opening, with a maximum shift of 24 hours." });
    }
  }
});
const update = z.strictObject(profileFields).partial().extend({ schedule: days.optional() })
  .refine(pairedLocation, { path: ["latitude"], message: "Provide both coordinates." })
  .refine((body) => (body.latitude === undefined) === (body.longitude === undefined), {
    path: ["latitude"], message: "Update or clear both coordinates together.",
  });

const relations = { schedule: { orderBy: { dayOfWeek: "asc" } }, _count: { select: { reviews: true } } } as const;
type Profile = Prisma.PharmacyGetPayload<{ include: typeof relations }>;

function serializeDays(schedule: Profile["schedule"]) {
  return schedule.map(({ dayOfWeek, isClosed, openingTime, closingTime, closesNextDay }) => ({
    dayOfWeek, isClosed, closesNextDay,
    openingTime: openingTime?.toISOString().slice(11, 16) ?? null,
    closingTime: closingTime?.toISOString().slice(11, 16) ?? null,
  }));
}

function serializeProfile(profile: Profile) {
  const { id, name, managerName, email, phone, whatsapp, address, isActive, createdAt } = profile;
  return {
    id, name, managerName, email, phone, whatsapp, address, isActive, createdAt,
    latitude: profile.latitude?.toNumber() ?? null, longitude: profile.longitude?.toNumber() ?? null,
    rating: profile.rating.toNumber(), reviewCount: profile._count.reviews,
    profileSetupRequired: !profile.profileCompletedAt,
    schedule: serializeDays(profile.schedule),
  };
}

function time(value?: string | null) {
  return value ? new Date(`1970-01-01T${value}:00.000Z`) : null;
}

async function saveProfile(id: string, body: z.infer<typeof update>) {
  const { schedule, ...fields } = body;
  return withUniqueIdentifiers(fields, () => prisma.$transaction(async (tx) => {
    const pharmacy = await tx.pharmacy.update({
      where: { id }, data: { ...fields, updatedAt: new Date() },
    });
    if (schedule) {
      await tx.pharmacySchedule.deleteMany({ where: { pharmacyId: id } });
      await tx.pharmacySchedule.createMany({ data: schedule.map((day) => ({
        pharmacyId: id, dayOfWeek: day.dayOfWeek, isClosed: day.isClosed,
        openingTime: day.isClosed ? null : time(day.openingTime),
        closingTime: day.isClosed ? null : time(day.closingTime),
        closesNextDay: !day.isClosed && day.closesNextDay,
      })) });
    }
    const count = schedule?.length ?? await tx.pharmacySchedule.count({ where: { pharmacyId: id } });
    const complete = !pharmacy.mustChangePassword && pharmacy.address &&
      pharmacy.latitude !== null && pharmacy.longitude !== null && count === 7;
    return tx.pharmacy.update({
      where: { id },
      data: { profileCompletedAt: complete ? pharmacy.profileCompletedAt ?? new Date() : null },
      include: relations,
    });
  }));
}

export const pharmacyRouter = Router();
// These middleware are scoped to the profile routes so later inbox routes can require completed onboarding.
pharmacyRouter.get("/profile", authenticate, requireRole("PHARMACY"), requirePermanentPassword, async (req, res) => {
  res.json(serializeProfile(await prisma.pharmacy.findUniqueOrThrow({
    where: { id: req.user!.id }, include: relations,
  })));
});
pharmacyRouter.put("/profile", authenticate, requireRole("PHARMACY"), requirePermanentPassword, async (req, res) => {
  res.json(serializeProfile(await saveProfile(req.user!.id, update.parse(req.body))));
});
pharmacyRouter.put("/schedule", authenticate, requireRole("PHARMACY"), requirePermanentPassword, async (req, res) => {
  const { days: schedule } = z.strictObject({ days }).parse(req.body);
  const profile = await saveProfile(req.user!.id, { schedule });
  res.json({ data: serializeDays(profile.schedule) });
});
