import { createHmac, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { AccountRole } from "../../generated/prisma/enums.js";
import { ApiError } from "../../utils/errors.js";

export async function loadAccount(role: AccountRole, id: string, db: Prisma.TransactionClient = prisma) {
  if (role === "ADMIN") {
    const account = await db.adminUser.findUnique({ where: { id } });
    return account && {
      id, role, fullName: account.fullName, email: account.email, phone: null,
      adminRole: account.role, isActive: account.isActive, passwordHash: account.passwordHash,
    };
  }
  if (role === "PHARMACY") {
    const account = await db.pharmacy.findUnique({ where: { id } });
    return account && {
      id, role, fullName: account.name, email: account.email, phone: account.phone, pharmacyId: id,
      mustChangePassword: account.mustChangePassword, profileSetupRequired: !account.profileCompletedAt,
      isActive: account.isActive, passwordHash: account.passwordHash,
    };
  }
  const account = await db.user.findUnique({ where: { id } });
  return account && {
    id, role, fullName: account.fullName, email: account.email, phone: account.phone,
    isActive: account.isActive, passwordHash: account.passwordHash,
  };
}

export type Account = NonNullable<Awaited<ReturnType<typeof loadAccount>>>;

export function assertActive(account: Account | null): asserts account is Account {
  if (!account) throw ApiError.unauthorized();
  if (!account.isActive) throw new ApiError(403, "ACCOUNT_SUSPENDED", "This account is suspended.");
}

export function sessionUser(account: Account) {
  const { passwordHash: _passwordHash, isActive: _isActive, ...user } = account;
  return user;
}

function hashRefresh(token: string) {
  return createHmac("sha256", env.JWT_REFRESH_SECRET).update(token).digest("hex");
}

function createRefresh(id: string) {
  return `${id}.${randomBytes(32).toString("base64url")}`;
}

function sessionResponse(account: Account, id: string, refreshToken: string, expiresAt: Date) {
  return {
    accessToken: jwt.sign({ sid: id, role: account.role }, env.JWT_ACCESS_SECRET, {
      subject: account.id, algorithm: "HS256", expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    }),
    refreshToken,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)),
    tokenType: "Bearer",
    user: sessionUser(account),
  };
}

export async function startSession(account: Account, remember = true) {
  assertActive(account);
  const id = randomUUID();
  const refreshToken = createRefresh(id);
  const lifetime = remember ? env.JWT_REFRESH_EXPIRES_IN : Math.min(env.JWT_REFRESH_EXPIRES_IN, 86_400);
  const expiresAt = new Date(Date.now() + lifetime * 1000);
  const now = new Date();
  const current = await prisma.$transaction(async (tx) => {
    const table = { ADMIN: "admin_users", PHARMACY: "pharmacies", PATIENT: "users" }[account.role];
    await tx.$queryRaw`SELECT id FROM ${Prisma.raw(table)} WHERE id = ${account.id}::uuid FOR UPDATE`;
    const currentAccount = await loadAccount(account.role, account.id, tx);
    assertActive(currentAccount);
    if (currentAccount.passwordHash !== account.passwordHash) throw ApiError.unauthorized();
    await tx.authSession.create({
      data: { id, accountId: account.id, role: account.role, refreshHash: hashRefresh(refreshToken), expiresAt },
    });
    await tx.authSession.deleteMany({ where: { accountId: account.id, role: account.role, expiresAt: { lte: now } } });
    if (account.role === "PATIENT") {
      await tx.user.update({ where: { id: account.id }, data: { lastActiveAt: now } });
    }
    return currentAccount;
  });
  return sessionResponse(current, id, refreshToken, expiresAt);
}

function refreshSessionId(token: string) {
  const [id] = token.split(".");
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\.[\w-]{43}$/i.test(token)) {
    throw ApiError.unauthorized();
  }
  return id!;
}

export async function rotateSession(token: string) {
  const id = refreshSessionId(token);
  const refreshHash = hashRefresh(token);
  const now = new Date();
  const session = await prisma.authSession.findFirst({ where: { id, refreshHash, expiresAt: { gt: now } } });
  if (!session) throw ApiError.unauthorized();
  const account = await loadAccount(session.role, session.accountId);
  assertActive(account);
  const refreshToken = createRefresh(id);
  await prisma.$transaction(async (tx) => {
    if (account.role === "PATIENT") {
      await tx.user.update({ where: { id: account.id }, data: { lastActiveAt: now } });
    }
    const changed = await tx.authSession.updateMany({
      where: { id, refreshHash, expiresAt: { gt: now } },
      data: { refreshHash: hashRefresh(refreshToken), lastSeenAt: now },
    });
    if (changed.count !== 1) throw ApiError.unauthorized();
  });
  return sessionResponse(account, id, refreshToken, session.expiresAt);
}

export async function revokeRefresh(token: string) {
  const id = refreshSessionId(token);
  await prisma.authSession.deleteMany({ where: { id, refreshHash: hashRefresh(token) } });
}
