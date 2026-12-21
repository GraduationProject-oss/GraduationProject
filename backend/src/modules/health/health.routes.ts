import { Router } from "express";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";

export const healthRouter = Router();

/** GET /api/health — reports the database and the AI service separately (openapi.yaml, Ops). */
healthRouter.get("/", async (_req, res) => {
  const [database, ai] = await Promise.all([checkDatabase(), checkAi()]);
  const healthy = database === "ok";
  res.status(healthy ? 200 : 503).json({
    status: healthy ? (ai === "fail" ? "degraded" : "ok") : "fail",
    checks: { database, ai, time: new Date().toISOString() },
  });
});

async function checkDatabase(): Promise<"ok" | "fail"> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return "ok";
  } catch {
    return "fail";
  }
}

async function checkAi(): Promise<"ok" | "fail" | "unknown"> {
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
      headers: env.AI_SERVICE_TOKEN ? { Authorization: "Bearer " + env.AI_SERVICE_TOKEN } : {},
      redirect: "error", signal: AbortSignal.timeout(1500),
    });
    return res.ok ? "ok" : "fail";
  } catch {
    // The AI service is optional during early phases; manual entry keeps working without it.
    return "unknown";
  }
}
