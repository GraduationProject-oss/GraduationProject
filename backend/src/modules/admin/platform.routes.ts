import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAdminWrite } from "../../middleware/auth.js";
import { distributionSettings } from "../distribution/settings.js";
import { analyticsCsv, computeAnalytics } from "./analytics.js";
import type { Prisma } from "../../generated/prisma/client.js";

/**
 * The admin Reviews, Notifications and Settings pages (BE-12, WEB-09). Every admin role may read;
 * only ADMIN and SUPER_ADMIN may change settings (decisions.md, admin permissions).
 */
export const platformRouter = Router();

const pageQuery = {
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
};
const flag = z.enum(["true", "false"]).transform((value) => value === "true");
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

function page<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return { data, pageInfo: { hasMore, nextCursor: hasMore ? data.at(-1)!.id : null } };
}

function cursorArgs({ limit, cursor }: { limit: number; cursor?: string }) {
  return {
    take: limit + 1,
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

const reviewQuery = z.object({
  pharmacyId: z.uuid().optional(),
  from: instant.optional(),
  to: instant.optional(),
  maxRating: z.coerce.number().int().min(1).max(5).optional(),
  hasComment: flag.optional(),
  ...pageQuery,
});

const adminReviewInclude = {
  pharmacy: { select: { name: true } },
  user: { select: { fullName: true } },
  request: { select: { drugName: true, correctedDrugName: true } },
} as const satisfies Prisma.ReviewInclude;
type AdminReviewRow = Prisma.ReviewGetPayload<{ include: typeof adminReviewInclude }>;

function adminReview(row: AdminReviewRow) {
  return {
    id: row.id, requestId: row.requestId, userId: row.userId, pharmacyId: row.pharmacyId,
    pharmacyName: row.pharmacy.name, patientName: row.user.fullName,
    drugName: row.request.correctedDrugName ?? row.request.drugName,
    rating: row.rating, comment: row.comment, createdAt: row.createdAt,
  };
}

/**
 * GET /api/admin/reviews — newest first. `pharmacyId`, `from` and `to` set the scope of both the page
 * and its `summary`; `maxRating` and `hasComment` narrow only the page, so the tabs keep their totals.
 */
platformRouter.get("/reviews", async (req, res) => {
  const query = reviewQuery.parse(req.query);
  const scope: Prisma.ReviewWhereInput = {
    pharmacyId: query.pharmacyId,
    createdAt: query.from || query.to ? { gte: query.from, lt: query.to } : undefined,
  };
  const withComment: Prisma.ReviewWhereInput = { comment: { not: null } };
  const where: Prisma.ReviewWhereInput = {
    AND: [
      scope,
      query.maxRating ? { rating: { lte: query.maxRating } } : {},
      query.hasComment === true ? withComment : query.hasComment === false ? { comment: null } : {},
    ],
  };
  const [rows, groups, commentCount] = await Promise.all([
    prisma.review.findMany({ ...cursorArgs(query), where, include: adminReviewInclude }),
    prisma.review.groupBy({ by: ["rating"], where: scope, _count: { _all: true } }),
    prisma.review.count({ where: { AND: [scope, withComment] } }),
  ]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<1 | 2 | 3 | 4 | 5, number>;
  for (const group of groups) distribution[group.rating as 1 | 2 | 3 | 4 | 5] = group._count._all;
  const reviewCount = Object.values(distribution).reduce((sum, n) => sum + n, 0);
  const stars = Object.entries(distribution).reduce((sum, [rating, n]) => sum + Number(rating) * n, 0);
  res.json({
    ...page(rows.map(adminReview), query.limit),
    summary: {
      reviewCount, commentCount,
      // A scope with no reviews has no average, so the page can say "No data" instead of 0 (README metrics).
      averageRating: reviewCount ? Math.round((stars / reviewCount) * 10) / 10 : null,
      distribution,
    },
  });
});

const notificationQuery = z.object({
  status: z.enum(["PENDING", "SENT", "FAILED"]).optional(),
  channel: z.enum(["PUSH", "EMAIL"]).optional(),
  recipientType: z.enum(["USER", "PHARMACY"]).optional(),
  requestId: z.uuid().optional(),
  ...pageQuery,
});

/**
 * GET /api/admin/notifications — the delivery log (BE-07). Each row names its recipient, and the
 * `summary` counts every status for the same channel, recipient and request filters.
 */
platformRouter.get("/notifications", async (req, res) => {
  const query = notificationQuery.parse(req.query);
  const scope: Prisma.NotificationWhereInput = {
    channel: query.channel, recipientType: query.recipientType, requestId: query.requestId,
  };
  const [rows, groups] = await Promise.all([
    prisma.notification.findMany({ ...cursorArgs(query), where: { ...scope, status: query.status } }),
    prisma.notification.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
  ]);
  const ids = (type: "USER" | "PHARMACY") => [...new Set(rows.filter((r) => r.recipientType === type).map((r) => r.recipientId))];
  const [users, pharmacies] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: ids("USER") } }, select: { id: true, fullName: true } }),
    prisma.pharmacy.findMany({ where: { id: { in: ids("PHARMACY") } }, select: { id: true, name: true } }),
  ]);
  const names = new Map<string, string>([
    ...users.map((u) => [u.id, u.fullName] as [string, string]),
    ...pharmacies.map((p) => [p.id, p.name] as [string, string]),
  ]);
  const summary = { PENDING: 0, SENT: 0, FAILED: 0 };
  for (const group of groups) summary[group.status] = group._count._all;
  res.json({
    ...page(rows.map((row) => ({
      id: row.id, recipientType: row.recipientType, recipientId: row.recipientId,
      recipientName: names.get(row.recipientId) ?? null, requestId: row.requestId,
      channel: row.channel, status: row.status, title: row.title, body: row.body, isRead: row.isRead,
      attempts: row.attempts, sentAt: row.sentAt, createdAt: row.createdAt,
    })), query.limit),
    summary,
  });
});

/** The contract `SystemSettings`: the editable subset of `system_settings` (DEC-07, DEC-11). */
async function contractSettings() {
  const s = await distributionSettings();
  return {
    serviceAreaCity: s.serviceAreaCity,
    serviceAreaCenter: s.serviceAreaCenter,
    distributionRadiusMeters: s.distributionRadiusMeters,
    requestTimeoutMinutes: s.pendingTimeoutMinutes,
    defaultTimezone: s.timezone,
  };
}

function knownTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const settingsBody = z.strictObject({
  serviceAreaCity: z.string().trim().min(2).max(100),
  serviceAreaCenter: z.strictObject({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  distributionRadiusMeters: z.number().int().min(500, "Use at least 500 meters.").max(50_000, "Use at most 50 km."),
  requestTimeoutMinutes: z.number().int().min(5, "Use at least 5 minutes.").max(10_080, "Use at most 7 days.").nullable(),
  defaultTimezone: z.string().trim().refine(knownTimeZone, "Use an IANA time zone such as Africa/Cairo."),
});

platformRouter.get("/settings", async (_req, res) => {
  res.json(await contractSettings());
});

/**
 * PUT /api/admin/settings — replaces every contract field at once. The pending timeout is read at
 * each settle, so a change applies to requests that are already open (DEC-07 records this).
 */
platformRouter.put("/settings", requireAdminWrite, async (req, res) => {
  const body = settingsBody.parse(req.body);
  const values: Record<string, string> = {
    "service_area.governorate": body.serviceAreaCity,
    "service_area.center_lat": String(body.serviceAreaCenter.latitude),
    "service_area.center_lng": String(body.serviceAreaCenter.longitude),
    "distribution.radius_km": String(body.distributionRadiusMeters / 1000),
    "request.pending_timeout_minutes": body.requestTimeoutMinutes === null ? "null" : String(body.requestTimeoutMinutes),
    timezone: body.defaultTimezone,
  };
  await prisma.$transaction(Object.entries(values).map(([key, value]) =>
    prisma.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } })));
  res.json(await contractSettings());
});

/** Both endpoints require `from` and `to`; the period may span at most 366 days. */
const periodQuery = z.object({ from: instant, to: instant })
  .refine((p) => p.to > p.from, { path: ["to"], message: "The end must be after the start." })
  .refine((p) => p.to.getTime() - p.from.getTime() <= 366 * 86_400_000, { path: ["to"], message: "Use a period of at most 366 days." });

/** GET /api/admin/analytics — every dashboard metric for the period (BE-12, AT-13). */
platformRouter.get("/analytics", async (req, res) => {
  res.json(await computeAnalytics(periodQuery.parse(req.query)));
});

/** GET /api/admin/reports?format=csv — the same numbers as the dashboard, as a download. */
platformRouter.get("/reports", async (req, res) => {
  z.object({ format: z.literal("csv").default("csv") }).parse({ format: req.query.format });
  const period = periodQuery.parse(req.query);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="pharma-finder-report_${day(period.from)}_${day(period.to)}.csv"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(analyticsCsv(await computeAnalytics(period)));
});
