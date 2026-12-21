import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import type { AdminUser } from "../../generated/prisma/client.js";
import { requireSuperAdmin } from "../../middleware/auth.js";
import { ApiError } from "../../utils/errors.js";
import { email, withUniqueIdentifiers } from "../auth/identity.js";
import { inviteAdmin } from "../auth/recovery.js";

/** Dashboard team accounts. SUPER_ADMIN only. */
export const adminsRouter = Router();
adminsRouter.use(requireSuperAdmin);

const role = z.enum(["SUPER_ADMIN", "ADMIN", "SUPPORT"]);
const createBody = z.strictObject({ fullName: z.string().trim().min(1).max(100), email, role });
const updateBody = z.strictObject({ role: role.optional(), isActive: z.boolean().optional() })
  .refine((body) => body.role !== undefined || body.isActive !== undefined, "Send a role or a status.");
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});
const adminRow = ({ id, fullName, email, role, isActive, createdAt }: AdminUser) =>
  ({ id, fullName, email, role, isActive, createdAt });
const invitation = (sent: boolean) => ({ status: sent ? "SENT" as const : "FAILED" as const });

adminsRouter.get("/", async (req, res) => {
  const { q, status, limit, cursor } = listQuery.parse(req.query);
  const text = { contains: q, mode: "insensitive" } as const;
  const rows = await prisma.adminUser.findMany({
    take: limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    where: {
      ...(q ? { OR: [{ fullName: text }, { email: text }] } : {}),
      isActive: status ? status === "ACTIVE" : undefined,
    },
  });
  const data = rows.slice(0, limit).map(adminRow);
  const hasMore = rows.length > limit;
  res.json({ data, pageInfo: { hasMore, nextCursor: hasMore ? data.at(-1)!.id : null } });
});

adminsRouter.post("/", async (req, res) => {
  const body = createBody.parse(req.body);
  // Nobody learns this password. The invitation link sets the first usable one.
  const passwordHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 12);
  const admin = await withUniqueIdentifiers(body, () => prisma.adminUser.create({ data: { ...body, passwordHash } }));
  res.status(201).json({ ...adminRow(admin), invitation: invitation(await inviteAdmin(admin.id, admin.email)) });
});

adminsRouter.post("/:adminId/invitation", async (req, res) => {
  const id = z.uuid().parse(req.params.adminId);
  const admin = await prisma.adminUser.findUnique({ where: { id } });
  if (!admin) throw ApiError.notFound();
  if (!admin.isActive) throw ApiError.conflict("INVALID_STATE", "This account is suspended.");
  res.json(invitation(await inviteAdmin(admin.id, admin.email)));
});

adminsRouter.patch("/:adminId", async (req, res) => {
  const id = z.uuid().parse(req.params.adminId);
  const body = updateBody.parse(req.body);
  if (id === req.user!.id) throw ApiError.conflict("INVALID_STATE", "Another super admin must change this account.");
  const updated = await prisma.$transaction(async (tx) => {
    // Locking every super admin serializes two of them removing each other, so one always remains.
    const supers = await tx.$queryRaw<{ id: string; is_active: boolean }[]>`
      SELECT id, is_active FROM admin_users WHERE role = 'SUPER_ADMIN' ORDER BY id FOR UPDATE`;
    if (!supers.some((row) => row.id === req.user!.id && row.is_active)) throw ApiError.forbidden();
    const { count } = await tx.adminUser.updateMany({
      where: { id }, data: { ...body, ...(body.isActive === false ? { resetHash: null, resetUntil: null } : {}) },
    });
    if (!count) throw ApiError.notFound();
    if (body.isActive === false) await tx.authSession.deleteMany({ where: { role: "ADMIN", accountId: id } });
    return tx.adminUser.findUniqueOrThrow({ where: { id } });
  });
  res.json(adminRow(updated));
});
