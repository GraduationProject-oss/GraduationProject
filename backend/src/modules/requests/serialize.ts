import { clock } from "../../utils/clock.js";
import type { Prisma, ResponseStatus } from "../../generated/prisma/client.js";
import { distanceMeters, isOpenAt, todayHours } from "../distribution/geo.js";
import { signedImageUrl } from "../drugs/storage.js";

/**
 * Contract shapes for requests and responses (openapi.yaml `DrugRequest*`, `PharmacyResponse`,
 * `InboxItem*`). Every view derives response expiry from the server clock, so an offer past its
 * `expiresAt` reads as EXPIRED even before the Phase 4 expiry job has run (state-machine.md).
 */
export const summaryInclude = {
  responses: { select: { id: true, status: true, expiresAt: true } },
  selectedPharmacy: { select: { name: true } },
  selectedResponse: { select: { expiresAt: true } },
} as const satisfies Prisma.DrugRequestInclude;

export const responsePharmacy = {
  select: {
    id: true, name: true, rating: true, address: true, latitude: true, longitude: true, phone: true, whatsapp: true,
    schedule: true, _count: { select: { reviews: true } },
  },
} as const;

export const detailInclude = {
  responses: { include: { pharmacy: responsePharmacy } },
  selectedResponse: { select: { expiresAt: true } },
  review: { include: { pharmacy: { select: { name: true } } } },
} as const satisfies Prisma.DrugRequestInclude;

type SummaryRow = Prisma.DrugRequestGetPayload<{ include: typeof summaryInclude }>;
type DetailRow = Prisma.DrugRequestGetPayload<{ include: typeof detailInclude }>;
type ResponseRow = DetailRow["responses"][number];
type RequestRow = Omit<DetailRow, "responses" | "selectedResponse" | "review">;

export function effectiveStatus(response: { status: ResponseStatus; expiresAt: Date }, now = clock.now()): ResponseStatus {
  return response.status === "ACTIVE" && response.expiresAt <= now ? "EXPIRED" : response.status;
}

/** The confirmed name is what the pharmacy sees; the typed or extracted original is kept for review (AI-07). */
export function names(row: { drugName: string; correctedDrugName: string | null }) {
  return {
    drugName: row.correctedDrugName ?? row.drugName,
    originalDrugName: row.correctedDrugName && row.correctedDrugName !== row.drugName ? row.drugName : null,
  };
}

export function requestLocation(row: { requestLatitude: Prisma.Decimal; requestLongitude: Prisma.Decimal }) {
  return { latitude: row.requestLatitude.toNumber(), longitude: row.requestLongitude.toNumber() };
}

export function serializeSummary(row: SummaryRow, now = clock.now()) {
  return {
    id: row.id,
    ...names(row),
    status: row.status,
    createdAt: row.createdAt,
    responseCount: row.responses.length,
    activeResponseCount: row.status === "RESPONDED"
      ? row.responses.filter((r) => effectiveStatus(r, now) === "ACTIVE").length : 0,
    selectedPharmacyName: row.selectedPharmacy?.name ?? null,
    expiresAt: row.status === "RESERVED" ? row.selectedResponse?.expiresAt ?? null : null,
  };
}

export function serializeRequest(row: RequestRow, options: { includeLocation: boolean }) {
  return {
    id: row.id,
    ...names(row),
    status: row.status,
    ...(options.includeLocation ? { location: requestLocation(row) } : {}),
    imageUrl: signedImageUrl(row.imagePublicId),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function serializeResponse(response: ResponseRow, origin: { latitude: number; longitude: number }, timeZone: string, now = clock.now()) {
  const p = response.pharmacy;
  const latitude = p.latitude?.toNumber() ?? null;
  const longitude = p.longitude?.toNumber() ?? null;
  return {
    id: response.id,
    requestId: response.requestId,
    pharmacyId: response.pharmacyId,
    pharmacy: {
      id: p.id, name: p.name, rating: p.rating.toNumber(), reviewCount: p._count.reviews, address: p.address,
      latitude, longitude,
      distanceMeters: latitude === null || longitude === null ? null : distanceMeters(origin, { latitude, longitude }),
      // BE-09: contact details are present only because this pharmacy responded to the request.
      phone: p.phone, whatsapp: p.whatsapp,
      isOpenNow: isOpenAt(p.schedule, now, timeZone),
      todayHours: todayHours(p.schedule, now, timeZone),
    },
    reservationMinutes: response.reservationMinutes,
    respondedAt: response.respondedAt,
    expiresAt: response.expiresAt,
    status: effectiveStatus(response, now),
    isSelected: response.isSelected,
    withdrawnAt: response.withdrawnAt,
  };
}

/** BE-09 ranking: shortest distance, then highest rating, then earliest response. */
export function rankResponses<T extends ReturnType<typeof serializeResponse>>(responses: T[]) {
  return [...responses].sort((a, b) =>
    (a.pharmacy.distanceMeters ?? Infinity) - (b.pharmacy.distanceMeters ?? Infinity) ||
    b.pharmacy.rating - a.pharmacy.rating ||
    a.respondedAt.getTime() - b.respondedAt.getTime());
}

export type Viewer = "PATIENT" | "PHARMACY" | "ADMIN";

/**
 * One request for its viewer. The owner sees every offer except withdrawn ones (DEC-14), a recipient
 * pharmacy sees only its own offer and never the patient's location or cancellation reason (DEC-04),
 * and an admin sees everything.
 */
export function serializeDetail(
  row: DetailRow,
  options: { includeLocation: boolean; onlyPharmacyId?: string; timeZone: string; viewer: Viewer },
  now = clock.now(),
) {
  const origin = requestLocation(row);
  const { viewer } = options;
  const visible = options.onlyPharmacyId ? row.responses.filter((r) => r.pharmacyId === options.onlyPharmacyId)
    : viewer === "PATIENT" ? row.responses.filter((r) => r.status !== "WITHDRAWN") : row.responses;
  const review = row.review && !options.onlyPharmacyId ? {
    id: row.review.id, requestId: row.review.requestId, userId: row.review.userId, pharmacyId: row.review.pharmacyId,
    pharmacyName: row.review.pharmacy.name, rating: row.review.rating, comment: row.review.comment, createdAt: row.review.createdAt,
  } : null;
  return {
    ...serializeRequest(row, options),
    completedAt: row.completedAt,
    cancelledAt: row.cancelledAt,
    expiredAt: row.expiredAt,
    ...(viewer === "PHARMACY" ? {} : { cancellationReason: row.cancellationReason }),
    selectedPharmacyId: options.onlyPharmacyId && row.selectedPharmacyId !== options.onlyPharmacyId ? null : row.selectedPharmacyId,
    selectedResponseId: options.onlyPharmacyId && row.selectedPharmacyId !== options.onlyPharmacyId ? null : row.selectedResponseId,
    expiresAt: row.status === "RESERVED" ? row.selectedResponse?.expiresAt ?? null : null,
    responses: rankResponses(visible.map((r) => serializeResponse(r, origin, options.timeZone, now))),
    review,
  };
}
