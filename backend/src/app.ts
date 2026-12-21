import cors from "cors";
import express, { Router } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { clientKey } from "./utils/clientIp.js";
import { requestId } from "./middleware/requestId.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { pharmacyRouter } from "./modules/pharmacy/pharmacy.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { devicesRouter } from "./modules/devices/devices.routes.js";
import { drugsRouter, ocrRouter } from "./modules/drugs/drugs.routes.js";
import { inboxRouter } from "./modules/pharmacy/inbox.routes.js";
import { requestsRouter } from "./modules/requests/requests.routes.js";
import { responsesRouter } from "./modules/responses/responses.routes.js";
import { reviewsRouter } from "./modules/reviews/reviews.routes.js";

/**
 * Module routers are mounted here as each task lands. Paths follow delivery-plan/openapi.yaml:
 *   /api/auth          BE-03   /api/users         BE-03
 *   /api/drugs, /ocr   BE-05   /api/requests      BE-06, BE-10
 *   /api/responses     BE-08   /api/pharmacy      BE-04, BE-07
 *   /api/reviews       BE-11   /api/devices       BE-07
 *   /api/admin         BE-04, BE-12
 */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(requestId);
  app.use(pinoHttp({ logger, customProps: (req) => ({ requestId: req.id }),
    customSuccessMessage: req => req.method + " request completed",
    customErrorMessage: req => req.method + " request failed" }));
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true, exposedHeaders: ["X-Request-Id", "Retry-After"] }));
  app.use(express.json({ limit: "1mb" }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: env.NODE_ENV === "production" ? 120 : 1000,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      keyGenerator: clientKey,
      handler: (req, res) =>
        res.status(429).json({
          error: { code: "RATE_LIMITED", message: "Too many attempts. Try again shortly.", requestId: req.id },
        }),
    }),
  );

  const api = Router();
  api.use("/health", healthRouter);
  api.use("/auth", authRouter);
  api.use("/users", usersRouter);
  api.use("/drugs", drugsRouter);
  api.use("/ocr", ocrRouter);
  api.use("/requests", requestsRouter);
  api.use("/responses", responsesRouter);
  api.use("/reviews", reviewsRouter);
  api.use("/pharmacy", pharmacyRouter);
  api.use("/pharmacy", inboxRouter);
  api.use("/devices", devicesRouter);
  api.use("/admin", adminRouter);
  app.use("/api", api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
