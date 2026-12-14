import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { clock } from "../../utils/clock.js";
import { ApiError } from "../../utils/errors.js";
import { distributionSettings } from "../distribution/settings.js";
import { lockAndSettle } from "../lifecycle/lifecycle.js";
import { requireOnboardedPharmacy } from "../pharmacy/inbox.routes.js";
import { names, rankResponses, requestLocation, responsePharmacy, serializeResponse } from "../requests/serialize.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CONTRACT_DURATIONS = [30, 60, 120, 240, 1440];
const createBody = z.strictObject({
  requestId: z.uuid(),
  reservationMinutes: z.number().int(),
});
const listQuery = z.object({
  status: z.enum(["ACTIVE", "EXPIRED", "SELECTED", "WITHDRAWN"]).optional(),
  open: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});
const rankedQuery = z.object({
  includeExpired: z.enum(["true", "false"]).transform((v) => v === "true").default(true),
});

const withRequest = {
  pharmacy: responsePharmacy,
  request: {
    select: {
      id: true, drugName: true, correctedDrugName: true, status: true, requestLatitude: true, requestLongitude: true,
      selectedResponseId: true, completedAt: true, cancelledAt: true, expiredAt: true, imagePublicId: true,
    },
  },
} as const satisfies Prisma.PharmacyResponseInclude;
type OwnResponse = Prisma.PharmacyResponseGetPayload<{ include: typeof withRequest }>;

/**
 * The pharmacy's own offer with the request it answers, so the active list and history render
 * without one call per row (WEB-07, WEB-08). It never carries the patient's identity or location.
 */
function ownResponse(row: OwnResponse, timeZone: string, now: Date) {
  const { request } = row;
  return {
    ...serializeResponse({ ...row, requestId: row.requestId }, requestLocation(request), timeZone, now),
    request: {
      id: request.id,
      drugName: names(request).drugName,
      status: request.status,
      hasImage: Boolean(request.imagePublicId),
      selectedThisResponse: request.selectedResponseId === row.id,
      completedAt: request.completedAt,
      cancelledAt: request.cancelledAt,
      expiredAt: request.expiredAt,
    },
  };
}

const notEligible = () => new ApiError(403, "NOT_ELIGIBLE", "This pharmacy did not receive the request.");

export const responsesRouter = Router();
responsesRouter.use(authenticate);

/**
 * POST /api/responses — a pharmacy reports the medication available for one of the five durations
 * (BE-08, DEC-05). Only a recipient of the request may respond (NOT_ELIGIBLE otherwise). The request
 * row is locked and settled first, so an offer never lands on a request that expired at that instant
 * (DEC-08). The first valid offer moves PENDING to RESPONDED and records `firstResponseAt` (T2);
 * later offers keep it (T13). Repeating the same duration returns the stored offer with 200; another
 * duration, or responding again after withdrawing, is a DUPLICATE_RESPONSE (DEC-14).
 */
responsesRouter.post("/", requireRole("PHARMACY"), requireOnboardedPharmacy, async (req, res) => {
  const body = createBody.parse(req.body);
  const pharmacyId = req.user!.id;
  const settings = await distributionSettings();
  const allowed = settings.allowedDurations.filter((m) => CONTRACT_DURATIONS.includes(m));
  if (!allowed.includes(body.reservationMinutes)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Check the highlighted fields.", [
      { field: "reservationMinutes", message: `Choose one of ${allowed.join(", ")} minutes.` },
    ]);
  }
  const now = clock.now();
  const outcome = await prisma.$transaction(async (tx) => {
    const recipient = await tx.requestRecipient.findUnique({
      where: { requestId_pharmacyId: { requestId: body.requestId, pharmacyId } }, select: { id: true },
    });
    if (!recipient) return { error: notEligible() };
    const status = await lockAndSettle(tx, body.requestId, now);
    const existing = await tx.pharmacyResponse.findUnique({
      where: { requestId_pharmacyId: { requestId: body.requestId, pharmacyId } }, select: { id: true, reservationMinutes: true, status: true },
    });
    if (existing) {
      if (existing.status !== "WITHDRAWN" && existing.reservationMinutes === body.reservationMinutes) return { id: existing.id, created: false };
      return { error: ApiError.conflict("DUPLICATE_RESPONSE", existing.status === "WITHDRAWN"
        ? "This pharmacy withdrew its offer for this request." : "This pharmacy already responded to this request.") };
    }
    if (status !== "PENDING" && status !== "RESPONDED") return { error: ApiError.conflict("REQUEST_CLOSED", "This request is already closed.") };
    const created = await tx.pharmacyResponse.create({
      data: {
        requestId: body.requestId, pharmacyId, reservationMinutes: body.reservationMinutes,
        respondedAt: now, expiresAt: new Date(now.getTime() + body.reservationMinutes * 60_000), status: "ACTIVE",
      },
    });
    if (status === "PENDING") {
      await tx.drugRequest.update({ where: { id: body.requestId }, data: { status: "RESPONDED", firstResponseAt: now } });
    }
    return { id: created.id, created: true };
  });
  if (outcome.error) throw outcome.error;
  const row = await prisma.pharmacyResponse.findUniqueOrThrow({ where: { id: outcome.id }, include: withRequest });
  res.status(outcome.created ? 201 : 200).json(ownResponse(row, settings.timezone, now));
});

/**
 * GET /api/responses — the pharmacy's own offers. `open=true` returns the offers still in play: ACTIVE
 * before `expiresAt` on a RESPONDED request, or SELECTED on a RESERVED request before its deadline,
 * soonest deadline first (WEB-07). Otherwise newest first, optionally by effective `status`.
 */
responsesRouter.get("/", requireRole("PHARMACY"), requireOnboardedPharmacy, async (req, res) => {
  const query = listQuery.parse(req.query);
  const pharmacyId = req.user!.id;
  const now = clock.now();
  const where: Prisma.PharmacyResponseWhereInput = { pharmacyId };
  const and: Prisma.PharmacyResponseWhereInput[] = [];
  if (query.status === "ACTIVE") and.push({ status: "ACTIVE", expiresAt: { gt: now } });
  else if (query.status === "EXPIRED") and.push({ OR: [{ status: "EXPIRED" }, { status: "ACTIVE", expiresAt: { lte: now } }] });
  else if (query.status) and.push({ status: query.status });
  const live: Prisma.PharmacyResponseWhereInput = { expiresAt: { gt: now }, OR: [
    { status: "ACTIVE", request: { status: "RESPONDED" } },
    { status: "SELECTED", request: { status: "RESERVED" } },
  ] };
  if (query.open === true) and.push(live);
  if (query.open === false) and.push({ NOT: live });
  if (and.length) where.AND = and;
  const rows = await prisma.pharmacyResponse.findMany({
    where,
    include: withRequest,
    take: query.limit + 1,
    orderBy: query.open ? [{ expiresAt: "asc" }, { id: "asc" }] : [{ respondedAt: "desc" }, { id: "desc" }],
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const { timezone } = await distributionSettings();
  const page = rows.slice(0, query.limit);
  const hasMore = rows.length > query.limit;
  res.json({
    data: page.map((row) => ownResponse(row, timezone, now)),
    pageInfo: { hasMore, nextCursor: hasMore ? page.at(-1)!.id : null },
  });
});

/**
 * GET /api/responses/request/{requestId} — the patient's ranked offer list (FR-08, BE-09): shortest
 * distance, then highest rating, then earliest response. Contact details appear only here and in the
 * request detail, only for the request's owner (or an admin), and only for pharmacies that responded.
 * Withdrawn offers are left out for the patient.
 */
responsesRouter.get("/request/:requestId", requireRole("PATIENT", "ADMIN"), async (req, res) => {
  const id = z.uuid().safeParse(req.params.requestId);
  if (!id.success) throw ApiError.notFound();
  const query = rankedQuery.parse(req.query);
  const user = req.user!;
  const request = await prisma.drugRequest.findFirst({
    where: { id: id.data, ...(user.role === "PATIENT" ? { userId: user.id } : {}) },
    include: { responses: { include: { pharmacy: responsePharmacy } } },
  });
  if (!request) throw ApiError.notFound();
  const { timezone } = await distributionSettings();
  const now = clock.now();
  const origin = requestLocation(request);
  const data = rankResponses(request.responses
    .filter((r) => user.role === "ADMIN" || r.status !== "WITHDRAWN")
    .map((r) => serializeResponse(r, origin, timezone, now))
    .filter((r) => query.includeExpired || r.status !== "EXPIRED"));
  res.json({ data });
});

/**
 * DELETE /api/responses/{id} — withdraws the pharmacy's own ACTIVE, unselected offer before it
 * expires (T14, DEC-14). The row stays as WITHDRAWN with `withdrawnAt`. Withdrawing the last valid
 * offer returns the request to PENDING so the other recipients can still respond; the pending
 * timeout keeps counting from creation. A selected, expired or already withdrawn offer, or one on a
 * closed request, is an INVALID_STATE.
 */
responsesRouter.delete("/:responseId", requireRole("PHARMACY"), requireOnboardedPharmacy, async (req, res) => {
  const id = z.uuid().safeParse(req.params.responseId);
  if (!id.success) throw ApiError.notFound();
  const pharmacyId = req.user!.id;
  const owned = await prisma.pharmacyResponse.findFirst({ where: { id: id.data, pharmacyId }, select: { requestId: true } });
  if (!owned) throw ApiError.notFound();
  const now = clock.now();
  const error = await prisma.$transaction(async (tx) => {
    const status = await lockAndSettle(tx, owned.requestId, now);
    const response = await tx.pharmacyResponse.findUniqueOrThrow({ where: { id: id.data } });
    if (status !== "RESPONDED" || response.status !== "ACTIVE" || response.isSelected || response.expiresAt <= now) {
      return ApiError.conflict("INVALID_STATE", "A selected or expired response cannot be withdrawn.");
    }
    await tx.pharmacyResponse.update({ where: { id: response.id }, data: { status: "WITHDRAWN", withdrawnAt: now } });
    const remaining = await tx.pharmacyResponse.count({ where: { requestId: owned.requestId, status: "ACTIVE", expiresAt: { gt: now } } });
    if (!remaining) await tx.drugRequest.update({ where: { id: owned.requestId }, data: { status: "PENDING" } });
    return null;
  });
  if (error) throw error;
  res.status(204).end();
});
