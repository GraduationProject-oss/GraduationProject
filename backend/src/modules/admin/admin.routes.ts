import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireAdminWrite, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { clock } from "../../utils/clock.js";
import { email, pairedLocation, withUniqueIdentifiers } from "../auth/identity.js";
import { profileFields } from "../pharmacy/pharmacy.routes.js";
import { credentialsTitle, newCredentials, queueCredentials, sendCredentials } from "./credentials.js";
import { distributionSettings } from "../distribution/settings.js";
import { adminsRouter } from "./admins.routes.js";
import { platformRouter } from "./platform.routes.js";
import { pageArgs, requestPage, statusEnum } from "../requests/requests.routes.js";
import { detailInclude, serializeDetail, serializeSummary, summaryInclude } from "../requests/serialize.js";
import type { Prisma } from "../../generated/prisma/client.js";

const createPharmacy = z.strictObject({ ...profileFields, email })
  .refine(pairedLocation, { path: ["latitude"], message: "Provide both coordinates." });
const statusBody = z.strictObject({ isActive: z.boolean(), reason: z.string().max(500).nullish() });
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});
const pharmacyCounts = { _count: { select: { reviews: true, responses: true } } } as const;
const userCounts = { _count: { select: { requests: true } } } as const;
type PharmacyRow = Prisma.PharmacyGetPayload<{ include: typeof pharmacyCounts }>;
type UserRow = Prisma.UserGetPayload<{ include: typeof userCounts }>;
type Delivery = { status: "PENDING" | "SENT" | "FAILED"; createdAt: Date };

function pharmacyRow(p: PharmacyRow, delivery?: Delivery) {
  return {
    id: p.id, name: p.name, email: p.email, phone: p.phone, whatsapp: p.whatsapp, address: p.address,
    latitude: p.latitude?.toNumber() ?? null, longitude: p.longitude?.toNumber() ?? null,
    isActive: p.isActive, profileSetupRequired: !p.profileCompletedAt, mustChangePassword: p.mustChangePassword,
    rating: p.rating.toNumber(), reviewCount: p._count.reviews, responseCount: p._count.responses,
    credentialsSentAt: p.credentialsSentAt, createdAt: p.createdAt,
    credentialsDeliveryStatus: (delivery?.status === "PENDING" && Date.now() - delivery.createdAt.getTime() > 60_000)
      ? "FAILED" : delivery?.status ?? (p.credentialsSentAt ? "SENT" : null),
  };
}

function userRow(u: UserRow) {
  const { id, fullName, email, phone, isActive, createdAt, lastActiveAt } = u;
  return { id, fullName, email, phone, isActive, createdAt, lastActiveAt, requestCount: u._count.requests };
}

function page<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return { data, pageInfo: { hasMore, nextCursor: hasMore ? data.at(-1)!.id : null } };
}

function pagination({ limit, cursor }: z.infer<typeof listQuery>) {
  return {
    take: limit + 1,
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("ADMIN"));
adminRouter.use(platformRouter);
adminRouter.use("/admins", adminsRouter);
adminRouter.get("/users", async (req, res) => {
  const query = listQuery.parse(req.query);
  const text = { contains: query.q, mode: "insensitive" } as const;
  const rows = await prisma.user.findMany({
    ...pagination(query),
    where: {
      ...(query.q ? { OR: [{ fullName: text }, { email: text }, { phone: text }] } : {}),
      isActive: query.status ? query.status === "ACTIVE" : undefined,
    },
    include: userCounts,
  });
  res.json(page(rows.map(userRow), query.limit));
});

adminRouter.patch("/users/:userId/status", requireAdminWrite, async (req, res) => {
  const id = z.uuid().parse(req.params.userId);
  const { isActive } = statusBody.parse(req.body);
  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.user.updateMany({ where: { id }, data: { isActive } });
    if (!changed.count) throw ApiError.notFound();
    if (!isActive) await tx.authSession.deleteMany({ where: { role: "PATIENT", accountId: id } });
    return tx.user.findUniqueOrThrow({ where: { id }, include: userCounts });
  });
  res.json(userRow(updated));
});

adminRouter.get("/pharmacies", async (req, res) => {
  const query = listQuery.parse(req.query);
  const text = { contains: query.q, mode: "insensitive" } as const;
  const rows = await prisma.pharmacy.findMany({
    ...pagination(query),
    where: {
      ...(query.q ? { OR: [{ name: text }, { address: text }, { email: text }, { phone: text }] } : {}),
      isActive: query.status ? query.status === "ACTIVE" : undefined,
    },
    include: pharmacyCounts,
  });
  const deliveries = await prisma.notification.findMany({
    where: {
      recipientType: "PHARMACY", recipientId: { in: rows.map((p) => p.id) },
      channel: "EMAIL", title: credentialsTitle,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    distinct: ["recipientId"],
    select: { recipientId: true, status: true, createdAt: true },
  });
  const byId = new Map(deliveries.map((delivery) => [delivery.recipientId, delivery]));
  res.json(page(rows.map((row) => pharmacyRow(row, byId.get(row.id))), query.limit));
});

adminRouter.post("/pharmacies", requireAdminWrite, async (req, res) => {
  const body = createPharmacy.parse(req.body);
  const { password, passwordHash } = await newCredentials();
  const { pharmacy, attempt } = await withUniqueIdentifiers(body, () => prisma.$transaction(async (tx) => {
    const pharmacy = await tx.pharmacy.create({
      data: { ...body, passwordHash, mustChangePassword: true }, include: pharmacyCounts,
    });
    return { pharmacy, attempt: await queueCredentials(tx, pharmacy.id) };
  }));
  const credentialsDelivery = await sendCredentials(pharmacy, attempt, password);
  res.status(201).json({
    ...pharmacyRow({ ...pharmacy, credentialsSentAt: credentialsDelivery.status === "SENT" ? new Date() : null },
      { status: credentialsDelivery.status, createdAt: credentialsDelivery.attemptedAt }), credentialsDelivery,
  });
});

adminRouter.post("/pharmacies/:pharmacyId/credentials", requireAdminWrite, async (req, res) => {
  const id = z.uuid().parse(req.params.pharmacyId);
  const { password, passwordHash } = await newCredentials();
  const { pharmacy, attempt } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM pharmacies WHERE id = ${id}::uuid FOR UPDATE`;
    const pharmacy = await tx.pharmacy.findUnique({ where: { id } });
    if (!pharmacy) throw ApiError.notFound();
    if (!pharmacy.mustChangePassword || !pharmacy.isActive || pharmacy.credentialsSentAt) {
      throw ApiError.conflict("INVALID_STATE", "There is no failed onboarding email to retry.");
    }
    const recent = await tx.notification.findFirst({
      where: { recipientType: "PHARMACY", recipientId: id, channel: "EMAIL", title: credentialsTitle },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    if (recent?.status === "PENDING" && Date.now() - recent.createdAt.getTime() < 60_000) {
      throw ApiError.conflict("CONFLICT", "Credential delivery is already in progress.");
    }
    await tx.pharmacy.update({ where: { id }, data: { passwordHash } });
    await tx.authSession.deleteMany({ where: { role: "PHARMACY", accountId: id } });
    return { pharmacy, attempt: await queueCredentials(tx, id) };
  });
  res.json(await sendCredentials(pharmacy, attempt, password));
});

const requestQuery = z.object({
  status: statusEnum.optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});

/** GET /api/admin/requests — the Drug Requests page across all patients (WEB-06, BE-12 Phase 3 reads). */
adminRouter.get("/requests", async (req, res) => {
  const query = requestQuery.parse(req.query);
  const id = query.q ? z.uuid().safeParse(query.q) : null;
  const text = { contains: query.q, mode: "insensitive" } as const;
  const rows = await prisma.drugRequest.findMany({
    ...pageArgs(query),
    where: {
      status: query.status,
      createdAt: query.from || query.to ? {
        ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lt: new Date(query.to) } : {}),
      } : undefined,
      ...(query.q ? id?.success ? { id: id.data } : { OR: [{ drugName: text }, { correctedDrugName: text }] } : {}),
    },
    include: summaryInclude,
  });
  const now = clock.now();
  res.json(requestPage(rows.map((row) => serializeSummary(row, now)), query.limit));
});

/** GET /api/admin/requests/{id} — every response, including expired ones. */
adminRouter.get("/requests/:requestId", async (req, res) => {
  const id = z.uuid().safeParse(req.params.requestId);
  if (!id.success) throw ApiError.notFound();
  const row = await prisma.drugRequest.findUnique({ where: { id: id.data }, include: detailInclude });
  if (!row) throw ApiError.notFound();
  const { timezone } = await distributionSettings();
  res.json(serializeDetail(row, { includeLocation: true, timeZone: timezone, viewer: "ADMIN" }));
});

adminRouter.patch("/pharmacies/:pharmacyId/status", requireAdminWrite, async (req, res) => {
  const id = z.uuid().parse(req.params.pharmacyId);
  const { isActive } = statusBody.parse(req.body);
  const row = await prisma.$transaction(async (tx) => {
    const changed = await tx.pharmacy.updateMany({ where: { id }, data: { isActive } });
    if (!changed.count) throw ApiError.notFound();
    if (!isActive) await tx.authSession.deleteMany({ where: { role: "PHARMACY", accountId: id } });
    return tx.pharmacy.findUniqueOrThrow({ where: { id }, include: pharmacyCounts });
  });
  const delivery = await prisma.notification.findFirst({
    where: { recipientType: "PHARMACY", recipientId: id, channel: "EMAIL", title: credentialsTitle },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  res.json(pharmacyRow(row, delivery ?? undefined));
});
