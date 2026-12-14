import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => { process.env.EXPIRY_SWEEP_SECONDS = "0"; process.env.DELIVERY_RETRY_SECONDS = "0"; });
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: vi.fn().mockResolvedValue({ accepted: ["x"] }) }) } }));
vi.mock("../src/modules/distribution/push.js", () => ({ pushConfigured: () => false, sendPush: vi.fn() }));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");

const http = request(createApp());
const password = "Test-Pass-689";
const tag = randomUUID().slice(0, 8);
// Fixed periods long before any real data, so the counts are exactly the rows created here.
const period = { from: "2001-03-01T00:00:00.000Z", to: "2001-03-02T00:00:00.000Z" };
const zeroResponses = { from: "2001-05-01T00:00:00.000Z", to: "2001-05-02T00:00:00.000Z" };
const empty = { from: "2001-04-01T00:00:00.000Z", to: "2001-04-02T00:00:00.000Z" };
const at = (base: string, seconds: number) => new Date(new Date(base).getTime() + seconds * 1000);

// Writes real rows: point it at a migrated PostgreSQL database.
describe.runIf(process.env.RUN_REQUEST_INTEGRATION === "1")("admin analytics and the CSV report (acceptance.md §3)", () => {
  const ids = { admin: "", users: [] as string[], pharmacies: [] as string[], requests: [] as string[] };
  let headers: Record<string, string>;

  beforeAll(async () => {
    const email = `admin-analytics-${tag}@example.test`;
    ids.admin = (await prisma.adminUser.create({ data: { email, fullName: "Analytics", passwordHash: await bcrypt.hash(password, 4), role: "SUPPORT" } })).id;
    headers = { Authorization: "Bearer " + (await http.post("/api/auth/login").send({ email, password })).body.accessToken };

    const start = at(period.from, 3600);
    const patient = await prisma.user.create({ data: { fullName: "Metrics patient", email: `metrics-${tag}@example.test`, createdAt: at(period.from, 60) } });
    ids.users.push(patient.id);
    const pharmacy = (name: string, isActive = true) => prisma.pharmacy.create({ data: {
      name: name + " " + tag, email: `ph-${randomUUID().slice(0, 8)}@example.test`, isActive, createdAt: at(period.from, 10),
      phone: "+2012" + String(Math.floor(10_000_000 + Math.random() * 89_999_999)), passwordHash: "x",
    } });
    const [alpha, beta, idle] = [await pharmacy("Alpha"), await pharmacy("Beta"), await pharmacy("Idle", false)];
    ids.pharmacies.push(alpha.id, beta.id, idle.id);

    const newRequest = async (drugName: string, status: "COMPLETED" | "CANCELLED" | "EXPIRED" | "PENDING", createdAt: Date, extra = {}) => {
      const row = await prisma.drugRequest.create({ data: {
        userId: patient.id, drugName, status, createdAt, requestLatitude: 26.55, requestLongitude: 31.69, ...extra,
      } });
      ids.requests.push(row.id);
      return row;
    };
    const offer = (requestId: string, pharmacyId: string, respondedAt: Date, status: "SELECTED" | "EXPIRED" = "EXPIRED") =>
      prisma.pharmacyResponse.create({ data: {
        requestId, pharmacyId, respondedAt, reservationMinutes: 30, expiresAt: at(respondedAt.toISOString(), 1800), status, isSelected: status === "SELECTED",
      } });

    // Completed: two responses, the first at +60 s; the selected pharmacy is rated 4.
    const completed = await newRequest("panadol", "COMPLETED", start, {
      correctedDrugName: "Panadol Extra", firstResponseAt: at(start.toISOString(), 60), completedAt: at(start.toISOString(), 900),
    });
    const chosen = await offer(completed.id, alpha.id, at(start.toISOString(), 60), "SELECTED");
    await offer(completed.id, beta.id, at(start.toISOString(), 90));
    await prisma.drugRequest.update({ where: { id: completed.id }, data: { selectedPharmacyId: alpha.id, selectedResponseId: chosen.id } });
    await prisma.review.create({ data: { userId: patient.id, pharmacyId: alpha.id, requestId: completed.id, rating: 4, createdAt: at(start.toISOString(), 1000) } });
    // Cancelled without a response.
    await newRequest("Concor 5mg", "CANCELLED", at(start.toISOString(), 10), { cancelledAt: at(start.toISOString(), 600) });
    // Expired reservation: one response at +180 s.
    const expired = await newRequest("Panadol Extra", "EXPIRED", at(start.toISOString(), 20), {
      firstResponseAt: at(start.toISOString(), 200), expiredAt: at(start.toISOString(), 3000),
    });
    const reserved = await offer(expired.id, alpha.id, at(start.toISOString(), 200), "SELECTED");
    await prisma.drugRequest.update({ where: { id: expired.id }, data: { selectedPharmacyId: alpha.id, selectedResponseId: reserved.id } });
    // Pending without a response.
    await newRequest("Augmentin 1g", "PENDING", at(start.toISOString(), 30));
    // A separate period with a request but no response.
    await newRequest("Concor 5mg", "CANCELLED", at(zeroResponses.from, 3600), { cancelledAt: at(zeroResponses.from, 4000) });
  });

  afterAll(async () => {
    await prisma.review.deleteMany({ where: { requestId: { in: ids.requests } } });
    await prisma.drugRequest.updateMany({ where: { id: { in: ids.requests } }, data: { selectedResponseId: null, selectedPharmacyId: null } });
    await prisma.pharmacyResponse.deleteMany({ where: { requestId: { in: ids.requests } } });
    await prisma.drugRequest.deleteMany({ where: { id: { in: ids.requests } } });
    await prisma.pharmacy.deleteMany({ where: { id: { in: ids.pharmacies } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.authSession.deleteMany({ where: { accountId: ids.admin } });
    await prisma.adminUser.deleteMany({ where: { id: ids.admin } });
    await prisma.$disconnect();
  });

  it("matches the hand-calculated reference", async () => {
    const res = await http.get("/api/admin/analytics").query(period).set(headers);
    expect(res.status).toBe(200);
    expect(res.body.requests).toEqual({ total: 4, completed: 1, cancelled: 1, expired: 1, dataAvailable: true });
    expect(res.body.performance).toEqual({ averageResponseSeconds: 120, successRate: 0.5, completionRate: 0.25, dataAvailable: true });
    expect(res.body.users).toEqual({ total: 1, new: 1, active: 1, monthlyActive: 1, dataAvailable: true });
    expect(res.body.pharmacies).toMatchObject({ total: 3, active: 2, participating: 2, dataAvailable: true });
    expect(res.body.pharmacies.mostActive).toEqual([
      { pharmacyId: ids.pharmacies[0], name: "Alpha " + tag, responseCount: 2 },
      { pharmacyId: ids.pharmacies[1], name: "Beta " + tag, responseCount: 1 },
    ]);
    expect(res.body.pharmacies.topRated).toEqual([{ pharmacyId: ids.pharmacies[0], name: "Alpha " + tag, rating: 4, reviewCount: 1 }]);
    expect(res.body.medications).toEqual({
      mostRequested: [{ name: "Panadol Extra", count: 2 }, { name: "Augmentin 1g", count: 1 }, { name: "Concor 5mg", count: 1 }],
      mostReserved: [{ name: "Panadol Extra", count: 2 }],
      mostUnavailable: [{ name: "Concor 5mg", count: 1 }],
      dataAvailable: true,
    });
  });

  it("reports a zero success rate and no average when requests got no response", async () => {
    const res = await http.get("/api/admin/analytics").query(zeroResponses).set(headers);
    expect(res.body.performance).toEqual({ averageResponseSeconds: null, successRate: 0, completionRate: 0, dataAvailable: true });
  });

  it("returns null rates and no data for an empty period", async () => {
    const res = await http.get("/api/admin/analytics").query(empty).set(headers);
    expect(res.body.requests).toMatchObject({ total: 0, dataAvailable: false });
    expect(res.body.performance).toEqual({ averageResponseSeconds: null, successRate: null, completionRate: null, dataAvailable: false });
    expect(res.body.medications.dataAvailable).toBe(false);
  });

  it("downloads a CSV with the same numbers", async () => {
    const res = await http.get("/api/admin/reports").query({ ...period, format: "csv" }).set(headers);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.headers["content-disposition"]).toContain("pharma-finder-report_2001-03-01_2001-03-02.csv");
    const lines = res.text.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe("section,metric,name,value,note");
    expect(lines).toContain("requests,total,,4,");
    expect(lines).toContain("performance,success_rate,,0.5,");
    expect(lines).toContain("performance,average_response_seconds,,120,");
    expect(lines).toContain("medications,most_requested,Panadol Extra,2,");

    const none = await http.get("/api/admin/reports").query(empty).set(headers);
    expect(none.text).toContain("performance,success_rate,,,No data");
  });

  it("requires a valid period", async () => {
    expect((await http.get("/api/admin/analytics").set(headers)).status).toBe(422);
    expect((await http.get("/api/admin/analytics").query({ from: period.to, to: period.from }).set(headers)).status).toBe(422);
    expect((await http.get("/api/admin/reports").query({ ...period, format: "pdf" }).set(headers)).status).toBe(422);
  });
});
