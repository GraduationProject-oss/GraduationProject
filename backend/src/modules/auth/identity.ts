import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { ApiError } from "../../utils/errors.js";

export const email = z.string().trim().toLowerCase().max(255).pipe(z.email());

export const phone = z.string().max(40).transform((value) => {
  const digits = value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/[\s().-]/g, "");
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.startsWith("0")) return "+20" + digits.slice(1);
  return digits;
}).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Use an Egyptian local number or an international number with +."));

export const password = z.string().min(8).refine(
  (value) => Buffer.byteLength(value, "utf8") <= 72,
  "Password must be at most 72 bytes.",
);

/** Pharmacies and administrators. */
export const staffPassword = password.refine(
  (value) => value.length >= 10 && /[0-9]/.test(value), "Use at least 10 characters and one number.");

export const location = {
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
};

export function pairedLocation({ latitude, longitude }: z.infer<z.ZodObject<typeof location>>) {
  return (latitude == null && longitude == null) ||
    (typeof latitude === "number" && typeof longitude === "number");
}

export function isUniqueError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function withUniqueIdentifiers<T>(
  fields: { email?: string | null; phone?: string | null },
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (!isUniqueError(error)) throw error;
    const identifiers = [fields.email && `email:${fields.email}`, fields.phone && `phone:${fields.phone}`]
      .filter((identifier): identifier is string => Boolean(identifier));
    const existing = await prisma.authIdentifier.findMany({ where: { identifier: { in: identifiers } } });
    throw ApiError.conflict("DUPLICATE_IDENTIFIER", "This sign-in identifier is already in use.",
      existing.map(({ identifier }) => ({ field: identifier.split(":")[0], message: "Already in use." })));
  }
}
