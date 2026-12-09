import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

declare module "express-serve-static-core" {
  interface Request {
    id: string;
  }
}

/** Gives every request an id that is echoed in `X-Request-Id` and in every error body. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.header("x-request-id");
  req.id = incoming && incoming.length <= 100 ? incoming : `req_${randomUUID()}`;
  res.setHeader("X-Request-Id", req.id);
  next();
};
