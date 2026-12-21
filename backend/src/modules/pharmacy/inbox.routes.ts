import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requirePermanentPassword, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { clock } from "../../utils/clock.js";
import { distributionSettings } from "../distribution/settings.js";
import { signedImageUrl } from "../drugs/storage.js";
import { statusEnum } from "../requests/requests.routes.js";
import { names, requestLocation, responsePharmacy, serializeResponse } from "../requests/serialize.js";
import type { Prisma } from "../../generated/prisma/client.js";

const inboxQuery = z.object({
  status: statusEnum.optional(),
  responded: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});

const recipientInclude = (pharmacyId: string) => ({
  request: {
    include: {
      responses: { where: { pharmacyId }, include: { pharmacy: responsePharmacy } },
      _count: { select: { responses: true } },
    },
  },
}) as const satisfies Prisma.RequestRecipientInclude;

type RecipientRow = Prisma.RequestRecipientGetPayload<{ include: ReturnType<typeof recipientInclude> }>;

/** The fields a pharmacy may see before responding (UX-06, DEC-04): never the patient's identity, contact or exact location. */
function inboxItem(row: RecipientRow, timeZone: string, now: Date) {
  const request = row.request;
  const mine = request.responses[0];
  return {
    requestId: request.id,
    drugName: names(request).drugName,
    status: request.status,
    createdAt: request.createdAt,
    distanceMeters: row.distanceMeters,
    patientArea: null,
    hasImage: Boolean(request.imagePublicId),
    myResponse: mine ? serializeResponse(mine, requestLocation(request), timeZone, now) : null,
  };
}

/** The inbox and responses open only after onboarding: a temporary password or an incomplete profile is refused. */
export const requireOnboardedPharmacy: RequestHandler = (req, res, next) => requirePermanentPassword(req, res, (err?: unknown) => {
  if (err) return next(err);
  if (req.user!.profileSetupRequired) return next(ApiError.forbidden("Complete the pharmacy profile first."));
  next();
});

export const inboxRouter = Router();
inboxRouter.use(["/inbox", "/notifications"], authenticate, requireRole("PHARMACY"), requireOnboardedPharmacy);

// Every recipient has one email record, even when delivery fails or Push is disabled.
// Use it as the canonical in-app notice. Exclude onboarding messages.
inboxRouter.get("/notifications", async (req, res) => {
  const { unread, cursor, limit } = inboxQuery.pick({ cursor: true, limit: true })
    .extend({ unread: z.enum(["true", "false"]).optional() }).parse(req.query);
  const scope = { recipientType: "PHARMACY", recipientId: req.user!.id, channel: "EMAIL", requestId: { not: null } } as const;
  const [rows, unreadCount] = await prisma.$transaction([
    prisma.notification.findMany({
      where: { ...scope, ...(unread === "true" && { isRead: false }) },
      select: { id: true, requestId: true, createdAt: true, isRead: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: limit + 1,
    }),
    prisma.notification.count({ where: { ...scope, isRead: false } }),
  ]);
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  res.json({ data, unreadCount, pageInfo: { hasMore, nextCursor: hasMore ? data.at(-1)!.id : null } });
});

inboxRouter.put("/notifications/read", async (req, res) => {
  await prisma.notification.updateMany({
    where: { recipientType: "PHARMACY", recipientId: req.user!.id, requestId: { not: null }, isRead: false },
    data: { isRead: true },
  });
  res.sendStatus(204);
});

/** GET /api/pharmacy/inbox — requests distributed to this pharmacy, newest first (WEB-05, BE-07). */
inboxRouter.get("/inbox", async (req, res) => {
  const query = inboxQuery.parse(req.query);
  const pharmacyId = req.user!.id;
  const requestFilter: Prisma.DrugRequestWhereInput = {
    status: query.status,
    ...(query.responded === undefined ? {} : {
      responses: query.responded ? { some: { pharmacyId } } : { none: { pharmacyId } },
    }),
  };
  const rows = await prisma.requestRecipient.findMany({
    where: { pharmacyId, request: requestFilter },
    include: recipientInclude(pharmacyId),
    take: query.limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const { timezone } = await distributionSettings();
  const now = clock.now();
  const page = rows.slice(0, query.limit);
  const hasMore = rows.length > query.limit;
  res.json({
    data: page.map((row) => inboxItem(row, timezone, now)),
    // The cursor is the recipient row, so paging stays stable when a request changes state.
    pageInfo: { hasMore, nextCursor: hasMore ? page.at(-1)!.id : null },
  });
});

/**
 * GET /api/pharmacy/inbox/{requestId} — one received request. Opening it from Push or email marks
 * that request's notifications for this pharmacy as read.
 */
inboxRouter.get("/inbox/:requestId", async (req, res) => {
  const requestId = z.uuid().safeParse(req.params.requestId);
  if (!requestId.success) throw ApiError.notFound();
  const pharmacyId = req.user!.id;
  const row = await prisma.requestRecipient.findUnique({
    where: { requestId_pharmacyId: { requestId: requestId.data, pharmacyId } },
    include: recipientInclude(pharmacyId),
  });
  if (!row) throw ApiError.notFound();
  const settings = await distributionSettings();
  const now = clock.now();
  const item = inboxItem(row, settings.timezone, now);
  await prisma.notification.updateMany({
    where: { recipientType: "PHARMACY", recipientId: pharmacyId, requestId: row.requestId, isRead: false },
    data: { isRead: true },
  });
  res.json({
    ...item,
    imageUrl: signedImageUrl(row.request.imagePublicId),
    originalDrugName: names(row.request).originalDrugName,
    allowedDurations: settings.allowedDurations,
    ...(item.myResponse ? { otherResponseCount: row.request._count.responses - 1 } : {}),
  });
});
