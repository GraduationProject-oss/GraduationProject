import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

const app = createApp();

afterAll(() => prisma.$disconnect());

describe("GET /api/health", () => {
  it("reports the database as ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.checks.database).toBe("ok");
  });
});

describe("unknown routes", () => {
  it("return the contract Error shape", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: "NOT_FOUND" });
    expect(res.body.error.requestId).toMatch(/^req_/);
  });
});
