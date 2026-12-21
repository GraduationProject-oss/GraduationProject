import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: vi.fn().mockResolvedValue({ accepted: ["x"] }) }) } }));
vi.mock("../src/modules/distribution/push.js", () => ({ pushConfigured: () => false, sendPush: vi.fn() }));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");

const http = request(createApp());
const password = "Test-Pass-689";
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const tag = randomUUID().slice(0, 8);
const settingKeys = [
  "service_area.governorate", "service_area.center_lat", "service_area.center_lng",
  "distribution.radius_km", "request.pending_timeout_minutes", "timezone",
];

async function admin(role: "SUPER_ADMIN" | "ADMIN" | "SUPPORT") {
  const email = `admin-${role.toLowerCase()}-${tag}@example.test`;
  const row = await prisma.adminUser.create({ data: { email, fullName: "Test " + role, passwordHash: await bcrypt.hash(password, 4), role } });
  const login = await http.post("/api/auth/login").send({ email, password });
  return { id: row.id, headers: auth(login.body.accessToken) };
}

// Writes real rows: point it at a migrated, disposable PostgreSQL database.
describe.runIf(process.env.RUN_REQUEST_INTEGRATION === "1")("admin reviews, notification log and settings", () => {
  const ids = { admins: [] as string[], user: "", pharmacies: [] as string[], requests: [] as string[] };
  let support: Awaited<ReturnType<typeof admin>>;
  let manager: Awaited<ReturnType<typeof admin>>;
  let savedSettings: { key: string; value: string }[] = [];

  beforeAll(async () => {
    support = await admin("SUPPORT");
    manager = await admin("ADMIN");
    ids.admins.push(support.id, manager.id);
    savedSettings = await prisma.systemSetting.findMany({ where: { key: { in: settingKeys } }, select: { key: true, value: true } });

    const user = await prisma.user.create({ data: { fullName: "Reviewer " + tag, email: `reviewer-${tag}@example.test`, passwordHash: "x" } });
    ids.user = user.id;
    for (const [name, ratings] of [["Alpha " + tag, [5, 4, 2]], ["Beta " + tag, [1]]] as const) {
      const pharmacy = await prisma.pharmacy.create({ data: {
        name, email: `ph-${randomUUID().slice(0, 8)}@example.test`,
        phone: "+2012" + String(Math.floor(10_000_000 + Math.random() * 89_999_999)), passwordHash: "x",
      } });
      ids.pharmacies.push(pharmacy.id);
      for (const [i, rating] of ratings.entries()) {
        const req = await prisma.drugRequest.create({ data: {
          userId: user.id, drugName: "Panadol " + i, correctedDrugName: "Panadol Extra", status: "COMPLETED",
          requestLatitude: 26.55, requestLongitude: 31.69, selectedPharmacyId: pharmacy.id, completedAt: new Date(),
        } });
        ids.requests.push(req.id);
        await prisma.review.create({ data: {
          userId: user.id, pharmacyId: pharmacy.id, requestId: req.id, rating, comment: i === 0 ? "Comment " + rating : null,
        } });
      }
    }
    await prisma.notification.createMany({ data: [
      { recipientType: "PHARMACY", recipientId: ids.pharmacies[0], requestId: ids.requests[0], channel: "EMAIL", status: "SENT", title: "t", body: "b", attempts: 1, sentAt: new Date() },
      { recipientType: "PHARMACY", recipientId: ids.pharmacies[0], requestId: ids.requests[0], channel: "PUSH", status: "FAILED", title: "t", body: "b", attempts: 3 },
      { recipientType: "USER", recipientId: user.id, requestId: ids.requests[0], channel: "PUSH", status: "PENDING", title: "t", body: "b" },
    ] });
  });

  afterAll(async () => {
    await prisma.systemSetting.deleteMany({ where: { key: { in: settingKeys } } });
    if (savedSettings.length) await prisma.systemSetting.createMany({ data: savedSettings });
    await prisma.notification.deleteMany({ where: { requestId: { in: ids.requests } } });
    await prisma.review.deleteMany({ where: { requestId: { in: ids.requests } } });
    await prisma.drugRequest.deleteMany({ where: { id: { in: ids.requests } } });
    await prisma.pharmacy.deleteMany({ where: { id: { in: ids.pharmacies } } });
    await prisma.user.deleteMany({ where: { id: ids.user } });
    await prisma.authSession.deleteMany({ where: { accountId: { in: ids.admins } } });
    await prisma.adminUser.deleteMany({ where: { id: { in: ids.admins } } });
    await prisma.$disconnect();
  });

  it("lists a pharmacy's reviews with names and a summary that ignores the tab filters", async () => {
    const all = await http.get("/api/admin/reviews").query({ pharmacyId: ids.pharmacies[0] }).set(support.headers);
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(3);
    expect(all.body.data[0]).toMatchObject({ patientName: "Reviewer " + tag, drugName: "Panadol Extra", pharmacyName: "Alpha " + tag, userId: ids.user });
    expect(all.body.summary).toEqual({ reviewCount: 3, commentCount: 1, averageRating: 3.7, distribution: { 1: 0, 2: 1, 3: 0, 4: 1, 5: 1 } });

    const low = await http.get("/api/admin/reviews").query({ pharmacyId: ids.pharmacies[0], maxRating: 2 }).set(support.headers);
    expect(low.body.data.map((r: { rating: number }) => r.rating)).toEqual([2]);
    expect(low.body.summary.reviewCount).toBe(3);

    const commented = await http.get("/api/admin/reviews").query({ pharmacyId: ids.pharmacies[0], hasComment: "true" }).set(support.headers);
    expect(commented.body.data).toHaveLength(1);

    const paged = await http.get("/api/admin/reviews").query({ pharmacyId: ids.pharmacies[0], limit: 2 }).set(support.headers);
    expect(paged.body.pageInfo.hasMore).toBe(true);
    const next = await http.get("/api/admin/reviews").query({ pharmacyId: ids.pharmacies[0], limit: 2, cursor: paged.body.pageInfo.nextCursor }).set(support.headers);
    expect(next.body.data).toHaveLength(1);
  });

  it("returns a null average for a period without reviews", async () => {
    const empty = await http.get("/api/admin/reviews")
      .query({ pharmacyId: ids.pharmacies[0], from: "2020-01-01T00:00:00Z", to: "2020-01-02T00:00:00Z" }).set(support.headers);
    expect(empty.body).toMatchObject({ data: [], summary: { reviewCount: 0, averageRating: null } });
  });

  it("keeps support read-only across account mutations and delivery retries", async () => {
    const pharmacy = "/api/admin/pharmacies/" + ids.pharmacies[0];
    await http.patch(pharmacy + "/status").set(support.headers).send({isActive:false}).expect(403);
    await http.post(pharmacy + "/credentials").set(support.headers).expect(403);
    await http.patch("/api/admin/users/" + randomUUID() + "/status").set(support.headers).send({isActive:false}).expect(403);
  });

  it("logs deliveries with recipient names and status counts", async () => {
    const res = await http.get("/api/admin/notifications").query({ requestId: ids.requests[0] }).set(support.headers);
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ PENDING: 1, SENT: 1, FAILED: 1 });
    const names = res.body.data.map((n: { recipientName: string }) => n.recipientName).sort();
    expect(names).toEqual(["Alpha " + tag, "Alpha " + tag, "Reviewer " + tag]);

    const failedPush = await http.get("/api/admin/notifications").query({ requestId: ids.requests[0], status: "FAILED", channel: "PUSH" }).set(support.headers);
    expect(failedPush.body.data).toHaveLength(1);
    expect(failedPush.body.data[0]).toMatchObject({ attempts: 3, channel: "PUSH" });
    expect(failedPush.body.summary).toEqual({ PENDING: 1, SENT: 0, FAILED: 1 });
  });

  it("lets support read settings but only an admin change them", async () => {
    const current = await http.get("/api/admin/settings").set(support.headers);
    expect(current.status).toBe(200);
    expect(current.body).toHaveProperty("distributionRadiusMeters");

    const body = {
      serviceAreaCity: "Sohag", serviceAreaCenter: { latitude: 26.56, longitude: 31.7 },
      distributionRadiusMeters: 7500, requestTimeoutMinutes: null, defaultTimezone: "Africa/Cairo",
    };
    expect((await http.put("/api/admin/settings").set(support.headers).send(body)).status).toBe(403);

    const saved = await http.put("/api/admin/settings").set(manager.headers).send(body);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(body);
    expect((await http.get("/api/admin/settings").set(support.headers)).body).toEqual(body);

    const invalid = await http.put("/api/admin/settings").set(manager.headers)
      .send({ ...body, distributionRadiusMeters: 100, defaultTimezone: "Mars/Base" });
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("refuses the admin pages to other roles", async () => {
    const res = await http.get("/api/admin/reviews");
    expect(res.status).toBe(401);
  });
});
