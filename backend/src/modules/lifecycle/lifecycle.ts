import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { clock } from "../../utils/clock.js";
import { distributionSettings } from "../distribution/settings.js";
import type { Prisma, RequestStatus } from "../../generated/prisma/client.js";

/**
 * Request and response expiry (state-machine.md T4, T7, T10, T11). Every write that depends on the
 * request state first locks the request row, then settles the deadlines that have passed, so a write
 * never acts on a request whose last offer or reservation expired before the background job ran.
 */
type Tx = Prisma.TransactionClient;

export const OPEN_STATES: RequestStatus[] = ["PENDING", "RESPONDED"];
export const TERMINAL_STATES: RequestStatus[] = ["COMPLETED", "CANCELLED", "EXPIRED"];

/** Serializes concurrent selection, completion, cancellation, responses and expiry of one request. */
export async function lockRequest(tx: Tx, requestId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM drug_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
  return rows.length > 0;
}

/**
 * Applies every deadline that has passed at `now` to one locked request and returns its state.
 * Unselected offers past `expiresAt` become EXPIRED (T11). The request then expires when it waited
 * longer than the pending timeout (T4, DEC-07), when no selectable offer is left (T7, DEC-08), or
 * when its reservation deadline passed (T10). Expiry never deletes a row (rule 4).
 */
export async function settleRequest(tx: Tx, requestId: string, now: Date, pendingTimeoutMinutes: number | null) {
  await tx.pharmacyResponse.updateMany({
    where: { requestId, status: "ACTIVE", isSelected: false, expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
  const request = await tx.drugRequest.findUniqueOrThrow({
    where: { id: requestId },
    select: { status: true, createdAt: true, selectedResponse: { select: { expiresAt: true } } },
  });
  let expire = false;
  if (request.status === "PENDING") {
    expire = pendingTimeoutMinutes !== null && request.createdAt.getTime() + pendingTimeoutMinutes * 60_000 <= now.getTime();
  } else if (request.status === "RESPONDED") {
    expire = !(await tx.pharmacyResponse.count({ where: { requestId, status: "ACTIVE", expiresAt: { gt: now } } }));
  } else if (request.status === "RESERVED") {
    expire = !request.selectedResponse || request.selectedResponse.expiresAt <= now;
  }
  if (!expire) return request.status;
  await tx.drugRequest.update({ where: { id: requestId }, data: { status: "EXPIRED", expiredAt: now } });
  return "EXPIRED" as const;
}

/** Locks, settles and returns the request inside an interactive transaction. Null when it does not exist. */
export async function lockAndSettle(tx: Tx, requestId: string, now = clock.now()) {
  if (!(await lockRequest(tx, requestId))) return null;
  const { pendingTimeoutMinutes } = await distributionSettings();
  return settleRequest(tx, requestId, now, pendingTimeoutMinutes);
}

/** One pass of the expiry job: every request with a passed deadline, at most `batch` per call. */
export async function expireDue(now = clock.now(), batch = 200) {
  const { pendingTimeoutMinutes } = await distributionSettings();
  await prisma.pharmacyResponse.updateMany({
    where: { status: "ACTIVE", isSelected: false, expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
  const pendingCutoff = pendingTimeoutMinutes === null ? null : new Date(now.getTime() - pendingTimeoutMinutes * 60_000);
  const due = await prisma.drugRequest.findMany({
    where: { OR: [
      ...(pendingCutoff ? [{ status: "PENDING" as const, createdAt: { lte: pendingCutoff } }] : []),
      { status: "RESPONDED", responses: { none: { status: "ACTIVE", expiresAt: { gt: now } } } },
      { status: "RESERVED", selectedResponse: { expiresAt: { lte: now } } },
    ] },
    select: { id: true },
    take: batch,
  });
  let expired = 0;
  for (const { id } of due) {
    const status = await prisma.$transaction(async (tx) => {
      await lockRequest(tx, id);
      return settleRequest(tx, id, now, pendingTimeoutMinutes);
    });
    if (status === "EXPIRED") expired += 1;
  }
  return expired;
}

export function startExpiryJob() {
  if (!env.EXPIRY_SWEEP_SECONDS) return () => undefined;
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    expireDue()
      .then((count) => { if (count) logger.info({ count }, "Requests expired"); })
      .catch((err) => logger.error({ err }, "Expiry job failed"))
      .finally(() => { running = false; });
  }, env.EXPIRY_SWEEP_SECONDS * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
