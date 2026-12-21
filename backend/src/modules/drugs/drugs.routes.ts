import { Router, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { correctName, extractText, type AiName } from "./ai.js";
import { storePrescription } from "./storage.js";

/** Lower-case, Latin digits, single spaces: the same rule the dictionary's `normalized_name` uses. */
export function normalizeDrugName(value: string) {
  return value.normalize("NFKC")
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .toLowerCase().replace(/\s+/g, " ").trim();
}

const round = (n: number) => Math.round(n * 100) / 100;

export const suggestion = (row: { id: string; drugName: string; normalizedName: string }, value: number) =>
  ({ drugId: row.id, displayName: row.drugName, normalizedName: row.normalizedName, score: round(value) });

/** Maps names returned by the AI service onto dictionary entries, best score first, one entry per drug. */
async function toSuggestions(names: AiName[]) {
  if (names.length === 0) return [];
  const rows = await prisma.drugDictionary.findMany({
    where: { normalizedName: { in: names.map((n) => normalizeDrugName(n.name)) } },
  });
  const best = new Map<string, ReturnType<typeof suggestion>>();
  for (const { name, score: value } of names) {
    const row = rows.find((r) => r.normalizedName === normalizeDrugName(name));
    if (row && (best.get(row.id)?.score ?? -1) < value) best.set(row.id, suggestion(row, value));
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.displayName.localeCompare(b.displayName));
}

const searchQuery = z.object({
  q: z.string().trim().min(2).max(60),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().regex(/^\d{1,9}$/).optional(),
});
const correctBody = z.strictObject({ drugName: z.string().trim().min(1, "Enter a medication name.").max(255) });

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 } });

/** Identifies the image from its bytes, not its declared type or file name. */
function imageType(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mimetype: "image/jpeg", extension: "jpg" };
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mimetype: "image/png", extension: "png" };
  }
  if (buffer.length >= 12 && buffer.toString("latin1", 4, 8) === "ftyp" &&
      ["heic", "heix", "hevc", "heim", "heis", "mif1", "msf1"].includes(buffer.toString("latin1", 8, 12))) {
    return { mimetype: "image/heic", extension: "heic" };
  }
  return null;
}

const receiveImage: RequestHandler = (req, res, next) => {
  upload.single("image")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") return next(new ApiError(413, "FILE_TOO_LARGE", "Image must be 8 MB or smaller."));
      return next(new ApiError(422, "VALIDATION_ERROR", "Upload one image in the image field.", [{ field: "image", message: err.message }]));
    }
    next(err);
  });
};

const perUser = (limit: number) => rateLimit({
  windowMs: 60_000, limit, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => req.user!.id,
  handler: (req, res) => res.status(429).json({
    error: { code: "RATE_LIMITED", message: "Too many attempts. Try again shortly.", requestId: req.id },
  }),
});

export const drugsRouter = Router();
drugsRouter.use(authenticate);

/** GET /api/drugs/search — dictionary type-ahead (BE-05, FL-05). */
drugsRouter.get("/search", async (req, res) => {
  const query = searchQuery.parse(req.query);
  const q = normalizeDrugName(query.q);
  const offset = Number(query.cursor ?? 0);
  // Rank before pagination. Literal matching keeps SQL wildcards out of type-ahead.
  const rows = await prisma.$queryRaw<{id:string;drugName:string;normalizedName:string;relevance:number}[]>`
    SELECT id, drug_name AS "drugName", normalized_name AS "normalizedName",
      round(CASE
        WHEN normalized_name = ${q} THEN 1
        WHEN starts_with(normalized_name, ${q}) THEN least(0.99, 0.85 + 0.14 * coverage)
        WHEN strpos(normalized_name, ' ' || ${q}) > 0 THEN 0.70 + 0.14 * coverage
        ELSE 0.50 + 0.19 * coverage
      END, 2)::float8 AS relevance
    FROM (
      SELECT id, drug_name, normalized_name,
        ${Array.from(q).length}::numeric / greatest(1, char_length(normalized_name)) AS coverage
      FROM drug_dictionary WHERE strpos(normalized_name, ${q}) > 0
    ) matches
    ORDER BY relevance DESC, drug_name, id
    LIMIT ${query.limit + 1} OFFSET ${offset}`;
  const data = rows.slice(0, query.limit).map(row => suggestion(row, row.relevance));
  const hasMore = rows.length > query.limit;
  res.json({ data, pageInfo: { hasMore, nextCursor: hasMore ? String(offset + query.limit) : null } });
});

/** POST /api/drugs/correct — suggestions for a typed or extracted name (FR-05). */
drugsRouter.post("/correct", perUser(60), async (req, res) => {
  const { drugName } = correctBody.parse(req.body);
  res.json({ input: drugName, suggestions: await toSuggestions(await correctName(drugName)) });
});

export const ocrRouter = Router();

/**
 * POST /api/ocr — extracts text from a prescription and keeps the image as the caller's upload
 * (BE-05, DEC-04). The request itself is created later with the returned `imagePublicId`.
 */
ocrRouter.post("/", authenticate, requireRole("PATIENT"), perUser(10), receiveImage, async (req, res) => {
  const file = req.file;
  if (!file) throw new ApiError(422, "VALIDATION_ERROR", "Upload a prescription image.", [{ field: "image", message: "Required." }]);
  const type = imageType(file.buffer);
  if (!type) throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Upload a JPEG, PNG, or HEIC image.");
  const image = { buffer: file.buffer, ...type };
  const result = await extractText(image);
  const stored = await storePrescription(image).catch(() => null);
  if (stored) {
    await prisma.prescriptionUpload.create({
      data: { userId: req.user!.id, publicId: stored.publicId, imageUrl: stored.imageUrl, storage: stored.storage },
    });
  }
  const unreadable = result.text.trim() === "";
  res.json({
    text: result.text,
    suggestions: await toSuggestions(result.names),
    imageUrl: stored?.imageUrl ?? null,
    imagePublicId: stored?.publicId ?? null,
    warning: !stored ? "The image could not be saved. You can still submit the medication name."
      : unreadable ? (result.warning ?? "The image was unclear. Enter the medication name manually.") : result.warning,
    latencyMs: result.latencyMs,
  });
});

export { perUser };
