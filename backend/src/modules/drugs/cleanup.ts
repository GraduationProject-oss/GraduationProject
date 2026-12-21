import { prisma } from "../../config/prisma.js";
import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";
import { destroyImage } from "./storage.js";

export async function cleanupUploads(now = Date.now(), unused = env.UNUSED_UPLOAD_HOURS, closed = env.CLOSED_UPLOAD_DAYS, remove = destroyImage) {
  if (!unused && !closed) return;
  const abandoned = new Date(now - unused * 3600000);
  const terminal = new Date(now - closed * 86400000);
  // Lock against attachment, then recheck in a separate statement under READ COMMITTED.
  const batch = await prisma.$transaction(async tx => {
    const ids = await tx.$queryRaw<{id:string}[]>`
      SELECT u.id FROM prescription_uploads u LEFT JOIN drug_requests r ON r.image_public_id = u.public_id
      WHERE u.deleting_at IS NOT NULL
        OR (${unused} > 0 AND r.id IS NULL AND u.created_at <= ${abandoned})
        OR (${closed} > 0 AND r.status IN ('COMPLETED','EXPIRED','CANCELLED')
          AND COALESCE(r.completed_at,r.expired_at,r.cancelled_at) <= ${terminal})
      ORDER BY u.deleting_at NULLS FIRST, u.created_at LIMIT 50 FOR UPDATE OF u SKIP LOCKED`;
    const rows = [];
    for (const {id} of ids) {
      const upload = await tx.prescriptionUpload.findUniqueOrThrow({ where: {id} });
      const imagePublicId = upload.publicId;
      const request = await tx.drugRequest.findUnique({ where: {imagePublicId} });
      if (request) {
        const ended = request.completedAt ?? request.expiredAt ?? request.cancelledAt;
        if (!closed || !ended || ended > terminal || !["COMPLETED","CANCELLED","EXPIRED"].includes(request.status)) continue;
        await tx.drugRequest.update({ where: {imagePublicId}, data: {imagePublicId:null, imageUrl:null} });
      } else if (!upload.deletingAt && (!unused || upload.createdAt > abandoned)) continue;
      await tx.prescriptionUpload.update({ where: {id}, data: { deletingAt: new Date(now), imageUrl:null } });
      rows.push(upload);
    }
    return rows;
  }, {timeout: 60000});
  // Durable tombstones prevent reuse while storage is down. Both delete operations are idempotent.
  for (const row of batch) {
    try {
      await remove(row.publicId, row.storage);
      await prisma.prescriptionUpload.deleteMany({where:{id:row.id}});
    } catch { logger.warn("Prescription removal pending retry"); }
  }
}

export function startCleanup() {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try { await cleanupUploads(); }
    catch { logger.warn("Prescription cleanup failed"); }
    finally { running = false; }
  }, 3600000);
  return () => clearInterval(timer);
}
