import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { isUniqueError } from "../auth/identity.js";
import type { Prisma } from "../../generated/prisma/client.js";

const createBody = z.strictObject({
  requestId: z.uuid(),
  rating: z.number().int().min(1, "Choose 1 to 5 stars.").max(5, "Choose 1 to 5 stars."),
  comment: z.string().trim().max(1000).nullish(),
});
const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});

const reviewInclude = { pharmacy: { select: { name: true } } } as const satisfies Prisma.ReviewInclude;
type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

/** The contract `Review`. The author's id is shown only to that author and to admins. */
export function serializeReview(row: ReviewRow, viewer?: { id: string; role: string }) {
  const showAuthor = viewer?.role === "ADMIN" || viewer?.id === row.userId;
  return {
    id: row.id, requestId: row.requestId, ...(showAuthor ? { userId: row.userId } : {}),
    pharmacyId: row.pharmacyId, pharmacyName: row.pharmacy.name,
    rating: row.rating, comment: row.comment, createdAt: row.createdAt,
  };
}

/** Recomputes the stored average (one decimal) from every review of the pharmacy, inside the write transaction. */
async function refreshRating(tx: Prisma.TransactionClient, pharmacyId: string) {
  const { _avg } = await tx.review.aggregate({ where: { pharmacyId }, _avg: { rating: true } });
  await tx.pharmacy.update({ where: { id: pharmacyId }, data: { rating: Math.round((_avg.rating ?? 0) * 10) / 10 } });
}

export const reviewsRouter = Router();
reviewsRouter.use(authenticate);

/**
 * POST /api/reviews — the owner of a COMPLETED request rates its selected pharmacy once (BE-11,
 * FR-12). Another patient's request reads as 404; any other state is REQUEST_NOT_COMPLETED. A repeat
 * returns the stored review with 200 and leaves the average unchanged.
 */
reviewsRouter.post("/", requireRole("PATIENT"), async (req, res) => {
  const body = createBody.parse(req.body);
  const userId = req.user!.id;
  const request = await prisma.drugRequest.findFirst({
    where: { id: body.requestId, userId }, select: { status: true, selectedPharmacyId: true },
  });
  if (!request) throw ApiError.notFound();
  const existing = await prisma.review.findUnique({ where: { requestId: body.requestId }, include: reviewInclude });
  if (existing) return res.status(200).json(serializeReview(existing, req.user));
  if (request.status !== "COMPLETED" || !request.selectedPharmacyId) {
    throw ApiError.conflict("REQUEST_NOT_COMPLETED", "Only a completed request can be rated.");
  }
  const pharmacyId = request.selectedPharmacyId;
  try {
    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: { userId, pharmacyId, requestId: body.requestId, rating: body.rating, comment: body.comment || null },
        include: reviewInclude,
      });
      await refreshRating(tx, pharmacyId);
      return created;
    });
    res.status(201).json(serializeReview(review, req.user));
  } catch (error) {
    // Two submissions raced: the first one won, so the second reads it back.
    if (!isUniqueError(error)) throw error;
    const winner = await prisma.review.findUniqueOrThrow({ where: { requestId: body.requestId }, include: reviewInclude });
    res.status(200).json(serializeReview(winner, req.user));
  }
});

/**
 * GET /api/reviews/pharmacy/{id} — reviews newest first with the average and count. Patients and
 * admins may read any active pharmacy; a pharmacy may read only its own.
 */
reviewsRouter.get("/pharmacy/:pharmacyId", async (req, res) => {
  const id = z.uuid().safeParse(req.params.pharmacyId);
  if (!id.success) throw ApiError.notFound();
  const user = req.user!;
  if (user.role === "PHARMACY" && user.id !== id.data) throw ApiError.notFound();
  const query = listQuery.parse(req.query);
  const pharmacy = await prisma.pharmacy.findUnique({
    where: { id: id.data }, select: { rating: true, isActive: true, _count: { select: { reviews: true } } },
  });
  if (!pharmacy || (user.role === "PATIENT" && !pharmacy.isActive)) throw ApiError.notFound();
  const rows = await prisma.review.findMany({
    where: { pharmacyId: id.data },
    include: reviewInclude,
    take: query.limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, query.limit);
  const hasMore = rows.length > query.limit;
  res.json({
    data: page.map((row) => serializeReview(row, user)),
    pageInfo: { hasMore, nextCursor: hasMore ? page.at(-1)!.id : null },
    summary: { averageRating: pharmacy.rating.toNumber(), reviewCount: pharmacy._count.reviews },
  });
});
