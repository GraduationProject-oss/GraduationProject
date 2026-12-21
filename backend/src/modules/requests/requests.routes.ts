import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { isUniqueError } from "../auth/identity.js";
import { deliverRequest, eligiblePharmacies, recordDistribution } from "../distribution/distribution.js";
import { distanceMeters } from "../distribution/geo.js";
import { distributionSettings } from "../distribution/settings.js";
import { lockAndSettle } from "../lifecycle/lifecycle.js";
import { clock } from "../../utils/clock.js";
import { normalizeDrugName, perUser } from "../drugs/drugs.routes.js";
import { detailInclude, serializeDetail, serializeSummary, summaryInclude } from "./serialize.js";
import type { Prisma } from "../../generated/prisma/client.js";

const drugName = z.string().trim().min(1, "Enter a medication name.").max(255);
const createBody = z.strictObject({
  drugName,
  originalDrugName: z.string().trim().max(255).nullish(),
  location: z.strictObject({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  imageUrl: z.string().max(512).nullish(),
  imagePublicId: z.string().trim().min(1).max(255).nullish(),
}).refine((body) => !body.imageUrl || body.imagePublicId, {
  path: ["imagePublicId"], message: "Attach the image reference returned by the upload.",
});
const idempotencyKey = z.string().trim().min(1).max(64).regex(/^[\x21-\x7e]+$/, "Use printable ASCII characters.").optional();

export const statusEnum = z.enum(["PENDING", "RESPONDED", "RESERVED", "COMPLETED", "EXPIRED", "CANCELLED"]);
export const listQuery = z.object({
  status: statusEnum.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});

/** Newest first with a stable tiebreak; the cursor is the last returned id. */
export function requestPage<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return { data, pageInfo: { hasMore, nextCursor: hasMore ? data.at(-1)!.id : null } };
}

export function pageArgs({ limit, cursor }: { limit: number; cursor?: string }) {
  return {
    take: limit + 1,
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

const invalid = (field: string, message: string) => new ApiError(422, "VALIDATION_ERROR", "Check the highlighted fields.", [{ field, message }]);

async function existingForKey(userId: string, key: string) {
  return prisma.drugRequest.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey: key } }, include: detailInclude,
  });
}

export const requestsRouter = Router();
requestsRouter.use(authenticate);

/**
 * POST /api/requests — creates a PENDING request at the submission location and distributes it to
 * eligible pharmacies in the same transaction (BE-06, BE-07). A retried Idempotency-Key returns the
 * caller's existing request with 200 and only retries channels that have not been delivered.
 */
requestsRouter.post("/", requireRole("PATIENT"), perUser(20), async (req, res) => {
  const userId = req.user!.id;
  const key = idempotencyKey.parse(req.header("idempotency-key") ?? undefined);
  const settings = await distributionSettings();
  if (key) {
    const existing = await existingForKey(userId, key);
    if (existing) {
      void deliverRequest(existing.id);
      return res.status(200).json(serializeDetail(existing, { includeLocation: true, timeZone: settings.timezone, viewer: "PATIENT" }));
    }
  }
  const body = createBody.parse(req.body);
  if (distanceMeters(settings.serviceAreaCenter, body.location) > settings.serviceAreaRadiusMeters) {
    throw invalid("location", `Pharma Finder currently serves ${settings.serviceAreaCity} only.`);
  }

  let image: { imageUrl: string | null; imagePublicId: string } | null = null;
  if (body.imagePublicId) {
    const upload = await prisma.prescriptionUpload.findUnique({ where: { publicId: body.imagePublicId } });
    // DEC-04: only the caller's own accepted upload can be attached; another account's reference reads as unknown.
    if (!upload || upload.deletingAt || upload.userId !== userId) throw invalid("imagePublicId", "Upload the prescription again.");
    if (await prisma.drugRequest.findUnique({ where: { imagePublicId: upload.publicId }, select: { id: true } })) {
      throw invalid("imagePublicId", "This prescription is already attached to another request.");
    }
    image = { imageUrl: upload.imageUrl, imagePublicId: upload.publicId };
  }

  const confirmed = body.drugName;
  const original = body.originalDrugName?.trim() || confirmed;
  const dictionary = await prisma.drugDictionary.findFirst({
    where: { normalizedName: normalizeDrugName(confirmed) }, select: { id: true },
  });

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      if (image) {
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM prescription_uploads WHERE public_id = ${image.imagePublicId}
          AND user_id = ${userId}::uuid AND deleting_at IS NULL FOR UPDATE`;
        if (!locked.length) throw invalid("imagePublicId", "Upload the prescription again.");
      }
      const request = await tx.drugRequest.create({
        data: {
          userId, drugName: original, correctedDrugName: confirmed, dictionaryId: dictionary?.id ?? null,
          status: "PENDING", requestLatitude: body.location.latitude, requestLongitude: body.location.longitude,
          imageUrl: image?.imageUrl ?? null, imagePublicId: image?.imagePublicId ?? null, idempotencyKey: key ?? null,
        },
      });
      await recordDistribution(tx, request.id, await eligiblePharmacies(tx, body.location, settings, request.createdAt));
      return tx.drugRequest.findUniqueOrThrow({ where: { id: request.id }, include: detailInclude });
    });
  } catch (error) {
    if (!isUniqueError(error)) throw error;
    const existing = key ? await existingForKey(userId, key) : null;
    if (!existing) throw invalid("imagePublicId", "This prescription is already attached to another request.");
    return res.status(200).json(serializeDetail(existing, { includeLocation: true, timeZone: settings.timezone, viewer: "PATIENT" }));
  }
  void deliverRequest(created.id);
  res.status(201).json(serializeDetail(created, { includeLocation: true, timeZone: settings.timezone, viewer: "PATIENT" }));
});

/** GET /api/requests — the caller's own requests, newest first (BE-06). */
requestsRouter.get("/", requireRole("PATIENT"), async (req, res) => {
  const query = listQuery.parse(req.query);
  const rows = await prisma.drugRequest.findMany({
    ...pageArgs(query),
    where: { userId: req.user!.id, status: query.status },
    include: summaryInclude,
  });
  const now = clock.now();
  res.json(requestPage(rows.map((row) => serializeSummary(row, now)), query.limit));
});

/**
 * GET /api/requests/{id} — the owner sees every response with contact details; a recipient
 * pharmacy sees the request without the patient's location and only its own response (DEC-04);
 * an admin sees everything. Anyone else receives 404 so existence is not disclosed.
 */
requestsRouter.get("/:requestId", async (req, res) => {
  const id = z.uuid().safeParse(req.params.requestId);
  if (!id.success) throw ApiError.notFound();
  const user = req.user!;
  const where: Prisma.DrugRequestWhereInput = { id: id.data };
  if (user.role === "PATIENT") where.userId = user.id;
  if (user.role === "PHARMACY") {
    where.OR = [{ recipients: { some: { pharmacyId: user.id } } }, { responses: { some: { pharmacyId: user.id } } }];
  }
  const row = await prisma.drugRequest.findFirst({ where, include: detailInclude });
  if (!row) throw ApiError.notFound();
  const { timezone } = await distributionSettings();
  res.json(serializeDetail(row, {
    includeLocation: user.role !== "PHARMACY", onlyPharmacyId: user.role === "PHARMACY" ? user.id : undefined, timeZone: timezone,
    viewer: user.role,
  }));
});

const selectBody = z.strictObject({ responseId: z.uuid() });
const cancelBody = z.strictObject({ reason: z.string().trim().max(500).nullish() }).optional();
const closed = () => ApiError.conflict("REQUEST_CLOSED", "This request is already closed.");

/**
 * Runs one patient action on the caller's request inside a transaction that holds the request row
 * lock and has already applied every passed deadline (BE-10, state-machine rule 3). Another
 * patient's request reads as 404. The result is the request as its owner sees it after the change.
 */
async function patientAction(
  requestId: string,
  userId: string,
  action: (tx: Prisma.TransactionClient, status: string, now: Date) => Promise<unknown>,
) {
  const id = z.uuid().safeParse(requestId);
  if (!id.success) throw ApiError.notFound();
  const now = clock.now();
  const settings = await distributionSettings();
  // Expiry found while settling is committed even when the action itself is rejected.
  const outcome = await prisma.$transaction(async (tx) => {
    const owner = await tx.drugRequest.findFirst({ where: { id: id.data, userId }, select: { id: true } });
    if (!owner) return { error: ApiError.notFound() };
    const status = await lockAndSettle(tx, id.data, now);
    try {
      await action(tx, status!, now);
    } catch (error) {
      if (error instanceof ApiError) return { error };
      throw error;
    }
    return {};
  });
  if (outcome.error) throw outcome.error;
  const row = await prisma.drugRequest.findUniqueOrThrow({ where: { id: id.data }, include: detailInclude });
  return serializeDetail(row, { includeLocation: true, timeZone: settings.timezone, viewer: "PATIENT" }, now);
}

/**
 * POST /api/requests/{id}/select — reserves one valid offer (T5, T12). The offer must belong to the
 * request, be ACTIVE and strictly before its `expiresAt`; the request keeps that deadline (DEC-05).
 * Other offers stay ACTIVE until their own expiry but can no longer be selected (DEC-10). Repeating
 * the same selection returns the reserved request.
 */
requestsRouter.post("/:requestId/select", requireRole("PATIENT"), async (req, res) => {
  const { responseId } = selectBody.parse(req.body);
  res.json(await patientAction(String(req.params.requestId), req.user!.id, async (tx, status, now) => {
    const response = await tx.pharmacyResponse.findFirst({ where: { id: responseId, requestId: String(req.params.requestId) } });
    if (!response) throw new ApiError(422, "VALIDATION_ERROR", "Check the highlighted fields.", [{ field: "responseId", message: "This offer does not belong to the request." }]);
    if (status === "RESERVED" && response.isSelected) return;
    if (status !== "RESPONDED") throw closed();
    if (response.status !== "ACTIVE" || response.expiresAt <= now) {
      throw ApiError.conflict("RESPONSE_EXPIRED", "This offer is no longer available.");
    }
    await tx.pharmacyResponse.update({ where: { id: response.id }, data: { status: "SELECTED", isSelected: true } });
    await tx.drugRequest.update({
      where: { id: response.requestId },
      data: { status: "RESERVED", selectedPharmacyId: response.pharmacyId, selectedResponseId: response.id },
    });
  }));
});

/**
 * PUT /api/requests/{id}/cancel — allowed from PENDING, RESPONDED and RESERVED (DEC-09; T3, T6, T9).
 * Selection and response history are kept; open offers become unselectable with the request.
 */
requestsRouter.put("/:requestId/cancel", requireRole("PATIENT"), async (req, res) => {
  const body = cancelBody.parse(req.body ?? undefined);
  res.json(await patientAction(String(req.params.requestId), req.user!.id, async (tx, status, now) => {
    if (!["PENDING", "RESPONDED", "RESERVED"].includes(status)) throw closed();
    await tx.drugRequest.update({
      where: { id: String(req.params.requestId) },
      data: { status: "CANCELLED", cancelledAt: now, cancellationReason: body?.reason || null },
    });
  }));
});

/**
 * PUT /api/requests/{id}/complete — only from RESERVED and strictly before the reservation deadline
 * (T8). At or after the deadline the request has already been settled to EXPIRED (T10), and the call
 * fails with RESERVATION_EXPIRED. A retry after completion returns the completed request.
 */
requestsRouter.put("/:requestId/complete", requireRole("PATIENT"), async (req, res) => {
  res.json(await patientAction(String(req.params.requestId), req.user!.id, async (tx, status, now) => {
    if (status === "COMPLETED") return;
    if (status === "EXPIRED") {
      const request = await tx.drugRequest.findUniqueOrThrow({ where: { id: String(req.params.requestId) }, select: { selectedResponseId: true } });
      if (request.selectedResponseId) throw ApiError.conflict("RESERVATION_EXPIRED", "The reservation has expired.");
    }
    if (status !== "RESERVED") throw ApiError.conflict("INVALID_STATE", "Only a reserved request can be completed.");
    await tx.drugRequest.update({ where: { id: String(req.params.requestId) }, data: { status: "COMPLETED", completedAt: now } });
  }));
});
