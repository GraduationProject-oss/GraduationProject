import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/errors.js";

export type Role = "PATIENT" | "PHARMACY" | "ADMIN";
export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "SUPPORT";

export interface AuthUser {
  id: string;
  role: Role;
  adminRole?: AdminRole;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

/** Reads `Authorization: Bearer <jwt>`. Expired tokens return 401 TOKEN_EXPIRED so clients refresh once and retry. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) return next(ApiError.unauthorized());

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as jwt.JwtPayload & {
      role: Role;
      adminRole?: AdminRole;
    };
    req.user = { id: payload.sub as string, role: payload.role, adminRole: payload.adminRole };
    next();
  } catch (err) {
    next(err instanceof jwt.TokenExpiredError ? ApiError.tokenExpired() : ApiError.unauthorized());
  }
};

/** Allows only the given roles. Use after `authenticate`. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
