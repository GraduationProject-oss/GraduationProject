import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { ApiError } from "../utils/errors.js";

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(ApiError.notFound("Route not found."));
};

/** Every failure leaves the API in the contract's `Error` shape: `{ error: { code, message, requestId, details? } }`. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let apiError: ApiError;

  if (err instanceof ApiError) {
    apiError = err;
  } else if (err instanceof ZodError) {
    apiError = new ApiError(
      422, "VALIDATION_ERROR", "Check the highlighted fields.",
      err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    );
  } else if (err?.type === "entity.parse.failed") {
    apiError = ApiError.badRequest("The request body is not valid JSON.");
  } else {
    logger.error({ err, requestId: req.id }, "Unhandled error");
    apiError = new ApiError(500, "INTERNAL_ERROR", "Something went wrong. Try again.");
  }

  res.status(apiError.status).json({
    error: {
      code: apiError.code,
      message: apiError.message,
      requestId: req.id,
      ...(apiError.details ? { details: apiError.details } : {}),
    },
  });
};
