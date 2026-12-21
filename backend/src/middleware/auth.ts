import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { assertActive, loadAccount, sessionUser } from "../modules/auth/sessions.js";
import { ApiError } from "../utils/errors.js";

export type Role = "PATIENT" | "PHARMACY" | "ADMIN";
export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "SUPPORT";

export interface AuthUser {
  id: string;
  role: Role;
  adminRole?: AdminRole;
  sessionId: string;
  mustChangePassword?: boolean;
  profileSetupRequired?: boolean;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

/** Reads `Authorization: Bearer <jwt>`. Expired tokens return 401 TOKEN_EXPIRED so clients refresh once and retry. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) return next(ApiError.unauthorized());
  let payload: jwt.JwtPayload;
  try {
    const decoded = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded === "string") return next(ApiError.unauthorized());
    payload = decoded;
  } catch (err) {
    return next(err instanceof jwt.TokenExpiredError ? ApiError.tokenExpired() : ApiError.unauthorized());
  }
  if (!payload.sid || !payload.sub) return next(ApiError.unauthorized());
  const now = new Date();
  const session = await prisma.authSession.findFirst({
    where: { id: payload.sid, accountId: payload.sub, role: payload.role, expiresAt: { gt: now } },
  });
  if (!session) return next(ApiError.unauthorized());
  const account = await loadAccount(session.role, session.accountId);
  assertActive(account);
  if (account.role === "PATIENT" && now.getTime() - session.lastSeenAt.getTime() >= 300_000) {
    await prisma.$transaction([
      prisma.user.update({ where: { id: account.id }, data: { lastActiveAt: now } }),
      prisma.authSession.updateMany({ where: { id: session.id }, data: { lastSeenAt: now } }),
    ]);
  }
  req.user = { ...sessionUser(account), sessionId: session.id };
  next();
};

/** Allows only the given roles. Use after `authenticate`. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };

export const requireAdminWrite: RequestHandler = (req, _res, next) => {
  if (req.user?.adminRole === "ADMIN" || req.user?.adminRole === "SUPER_ADMIN") return next();
  next(ApiError.forbidden());
};

export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  next(req.user?.adminRole === "SUPER_ADMIN" ? undefined : ApiError.forbidden());
};

export const requirePermanentPassword: RequestHandler = (req, _res, next) => {
  if (req.user?.mustChangePassword) {
    return next(new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password first."));
  }
  next();
};
