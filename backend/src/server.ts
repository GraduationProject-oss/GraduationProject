import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { settleDeliveries, startDeliveryRetries } from "./modules/distribution/distribution.js";
import { startExpiryJob } from "./modules/lifecycle/lifecycle.js";

import { startCleanup } from "./modules/drugs/cleanup.js";

const stopCleanup = startCleanup();
const server = createApp().listen(env.PORT, () => {
  logger.info(`Pharma Finder API listening on http://localhost:${env.PORT}`);
});
// BE-07: failed Push or email deliveries are retried per channel while the request is still open.
const stopRetries = startDeliveryRetries();
// BE-08, BE-10: offers, reservations and unanswered requests expire on the server clock even when nobody reads them.
const stopExpiry = startExpiryJob();

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  stopCleanup();
  stopRetries();
  stopExpiry();
  server.close();
  await settleDeliveries();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
