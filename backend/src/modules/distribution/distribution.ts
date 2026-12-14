import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { mailer } from "../../config/mailer.js";
import { prisma } from "../../config/prisma.js";
import type { Notification, Prisma } from "../../generated/prisma/client.js";
import { boundingBox, distanceMeters, isOpenAt } from "./geo.js";
import { pushConfigured, sendPush } from "./push.js";
import type { DistributionSettings } from "./settings.js";

export const MAX_DELIVERY_ATTEMPTS = 3;
// DEC-04: previews name no medication, image or location. The pharmacy opens the inbox for details.
export const requestNotice = {
  title: "طلب دواء جديد قريب منك",
  body: "وصل طلب دواء جديد لصيدليتك على Pharma Finder. افتح الطلب لمعرفة التفاصيل والرد عليه.",
};

export const inboxLink = (requestId: string) => new URL(`/pharmacy/inbox/${requestId}`, env.WEB_URL).toString();

/**
 * Pharmacies eligible for a request at `point` (BE-07, DEC-11, DEC-12): an active account with a
 * completed profile, a pin within the distribution radius, and, unless the policy includes closed
 * pharmacies, open at the submission time.
 */
export async function eligiblePharmacies(
  tx: Prisma.TransactionClient,
  point: { latitude: number; longitude: number },
  settings: DistributionSettings,
  now = new Date(),
) {
  const box = boundingBox(point, settings.distributionRadiusMeters);
  const candidates = await tx.pharmacy.findMany({
    where: {
      isActive: true, profileCompletedAt: { not: null },
      latitude: box.latitude, longitude: box.longitude,
    },
    select: { id: true, latitude: true, longitude: true, schedule: true },
  });
  return candidates.flatMap((pharmacy) => {
    if (pharmacy.latitude === null || pharmacy.longitude === null) return [];
    const distance = distanceMeters(point, { latitude: pharmacy.latitude.toNumber(), longitude: pharmacy.longitude.toNumber() });
    if (distance > settings.distributionRadiusMeters) return [];
    if (!settings.includeClosedPharmacies && !isOpenAt(pharmacy.schedule, now, settings.timezone)) return [];
    return [{ pharmacyId: pharmacy.id, distanceMeters: distance }];
  }).sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/**
 * Stores the recipient list and one delivery record per recipient and channel inside the request's
 * transaction, so the inbox is populated even before Push or email are attempted. The unique
 * constraints keep a retried distribution to one inbox entry and one record per channel.
 */
export async function recordDistribution(
  tx: Prisma.TransactionClient,
  requestId: string,
  recipients: { pharmacyId: string; distanceMeters: number }[],
) {
  if (recipients.length === 0) return;
  await tx.requestRecipient.createMany({
    data: recipients.map((r) => ({ requestId, pharmacyId: r.pharmacyId, distanceMeters: r.distanceMeters })),
    skipDuplicates: true,
  });
  const withDevices = pushConfigured() ? new Set((await tx.deviceToken.findMany({
    where: { ownerType: "PHARMACY", ownerId: { in: recipients.map((r) => r.pharmacyId) }, isActive: true },
    select: { ownerId: true },
  })).map((t) => t.ownerId)) : new Set<string>();
  await tx.notification.createMany({
    data: recipients.flatMap((r) => [
      { recipientType: "PHARMACY" as const, recipientId: r.pharmacyId, requestId, channel: "EMAIL" as const, ...requestNotice },
      ...(withDevices.has(r.pharmacyId)
        ? [{ recipientType: "PHARMACY" as const, recipientId: r.pharmacyId, requestId, channel: "PUSH" as const, ...requestNotice }]
        : []),
    ]),
    skipDuplicates: true,
  });
}

async function send(notification: Notification): Promise<boolean> {
  if (!notification.requestId) return false;
  const link = inboxLink(notification.requestId);
  if (notification.channel === "PUSH") {
    return sendPush("PHARMACY", notification.recipientId, {
      title: notification.title, body: notification.body, link,
      data: { requestId: notification.requestId, type: "REQUEST_RECEIVED" },
    });
  }
  const pharmacy = await prisma.pharmacy.findUnique({ where: { id: notification.recipientId }, select: { email: true, name: true } });
  if (!pharmacy || !mailer) return false;
  const result = await mailer.sendMail({
    from: env.MAIL_FROM,
    to: pharmacy.email,
    subject: notification.title,
    text: `أهلًا ${pharmacy.name}\n\n${notification.body}\n\nافتح الطلب: ${link}\n\nلو مش مسجّل دخول هيطلب منك تسجيل الدخول الأول.`,
  });
  return result.accepted.length > 0;
}

/**
 * Attempts one delivery record. The conditional update claims the row so two workers never send the
 * same channel twice, and only this channel is retried when it fails.
 */
async function deliver(notification: Notification) {
  const claimed = await prisma.notification.updateMany({
    where: { id: notification.id, status: { not: "SENT" }, attempts: notification.attempts },
    data: { attempts: { increment: 1 }, status: "PENDING" },
  });
  if (!claimed.count) return;
  let ok = false;
  try {
    ok = await send(notification);
  } catch (err) {
    logger.warn({ err, notificationId: notification.id, channel: notification.channel }, "Request notification failed");
  }
  await prisma.notification.update({
    where: { id: notification.id },
    data: { status: ok ? "SENT" : "FAILED", sentAt: ok ? new Date() : null },
  });
}

const inflight = new Set<Promise<void>>();

function track(job: Promise<void>) {
  const tracked = job.catch((err) => logger.error({ err }, "Request delivery job failed")).finally(() => inflight.delete(tracked));
  inflight.add(tracked);
  return tracked;
}

/** Sends every undelivered channel for one request. Runs after the request is committed. */
export function deliverRequest(requestId: string) {
  return track((async () => {
    const pending = await prisma.notification.findMany({
      where: { requestId, recipientType: "PHARMACY", status: { not: "SENT" }, attempts: { lt: MAX_DELIVERY_ATTEMPTS } },
    });
    await Promise.all(pending.map(deliver));
  })());
}

/** Retries failed channels, and records abandoned mid-send, for requests that can still receive responses. */
export function retryFailedDeliveries(now = new Date()) {
  return track((async () => {
    const stale = new Date(now.getTime() - 120_000);
    const rows = await prisma.notification.findMany({
      where: {
        recipientType: "PHARMACY", attempts: { lt: MAX_DELIVERY_ATTEMPTS },
        request: { status: { in: ["PENDING", "RESPONDED"] } },
        OR: [{ status: "FAILED" }, { status: "PENDING", createdAt: { lt: stale } }],
      },
      take: 100,
    });
    await Promise.all(rows.map(deliver));
  })());
}

/** Waits for background deliveries to finish. Used by graceful shutdown and tests. */
export async function settleDeliveries() {
  while (inflight.size) await Promise.all([...inflight]);
}

export function startDeliveryRetries() {
  if (!env.DELIVERY_RETRY_SECONDS) return () => undefined;
  const timer = setInterval(() => void retryFailedDeliveries(), env.DELIVERY_RETRY_SECONDS * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
