import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const setup = vi.hoisted(() => {
  process.env.SMTP_HOST = "test-mail.invalid";
  process.env.DELIVERY_RETRY_SECONDS = "0";
  process.env.EXPIRY_SWEEP_SECONDS = "0";
  return { sendMail: vi.fn().mockResolvedValue({ accepted: ["x"] }) };
});
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: setup.sendMail }) } }));
vi.mock("../src/modules/distribution/push.js", () => ({ pushConfigured: () => false, sendPush: vi.fn() }));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { settleDeliveries } = await import("../src/modules/distribution/distribution.js");
const { expireDue } = await import("../src/modules/lifecycle/lifecycle.js");
const { clock } = await import("../src/utils/clock.js");

const http = request(createApp());
const password = "Test-Pass-689";
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
// About 12 km south of the Sohag center, away from the seeded pharmacies and the Phase 3 suite.
const point = { latitude: 26.45, longitude: 31.69 };
const offset = (meters: number) => ({ latitude: point.latitude + meters / 111_320, longitude: point.longitude });
const MINUTE = 60_000;

/** The shared test clock (acceptance.md): moves server time forward without touching rows. */
let shift = 0;
const realNow = clock.now;
clock.now = () => new Date(Date.now() + shift);
const advance = (minutes: number) => { shift += minutes * MINUTE; };

const ids = { pharmacies: [] as string[], users: [] as string[], admin: "" };
const openAllWeek = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek, isClosed: false, openingTime: new Date("1970-01-01T00:00:00Z"), closingTime: new Date("1970-01-01T00:00:00Z"), closesNextDay: true,
}));

async function pharmacy(name: string, place: { latitude: number; longitude: number }, rating = 0) {
  const email = `ph-${randomUUID().slice(0, 8)}@example.test`;
  const row = await prisma.pharmacy.create({ data: {
    name, email, phone: "+2012" + String(Math.floor(10_000_000 + Math.random() * 89_999_999)),
    passwordHash: await bcrypt.hash(password, 4), address: "Sohag", ...place, rating,
    profileCompletedAt: new Date(), schedule: { create: openAllWeek },
  } });
  ids.pharmacies.push(row.id);
  const login = await http.post("/api/auth/login").send({ email, password });
  return { id: row.id, headers: auth(login.body.accessToken) };
}

async function patient() {
  const email = `patient-${randomUUID().slice(0, 8)}@example.test`;
  const res = await http.post("/api/auth/register").send({ email, fullName: "Test patient", password });
  ids.users.push(res.body.user.id);
  return { id: res.body.user.id as string, headers: auth(res.body.accessToken) };
}

async function newRequest(owner: { headers: Record<string, string> }, drugName = "Augmentin 1g") {
  const res = await http.post("/api/requests").set(owner.headers).send({ drugName, location: point });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

const respond = (ph: { headers: Record<string, string> }, requestId: string, reservationMinutes: number) =>
  http.post("/api/responses").set(ph.headers).send({ requestId, reservationMinutes });

// Writes real rows: point it at a migrated, disposable PostgreSQL database.
describe.runIf(process.env.RUN_REQUEST_INTEGRATION === "1")("responses, reservation, closure and reviews", () => {
  let near: Awaited<ReturnType<typeof pharmacy>>;
  let mid: Awaited<ReturnType<typeof pharmacy>>;
  let tied: Awaited<ReturnType<typeof pharmacy>>;
  let outsider: Awaited<ReturnType<typeof pharmacy>>;
  let admin: Record<string, string>;

  beforeAll(async () => {
    near = await pharmacy("Near", offset(300), 3.5);
    mid = await pharmacy("Mid", offset(900), 4.8);
    tied = await pharmacy("Tied", offset(900), 4.8);
    outsider = await pharmacy("Outsider", offset(9_000));
    const email = `admin-${randomUUID().slice(0, 8)}@example.test`;
    ids.admin = (await prisma.adminUser.create({ data: {
      email, fullName: "Test admin", passwordHash: await bcrypt.hash(password, 4), role: "SUPPORT",
    } })).id;
    admin = auth((await http.post("/api/auth/login").send({ email, password })).body.accessToken);
  });

  afterEach(() => { shift = 0; });

  afterAll(async () => {
    clock.now = realNow;
    await settleDeliveries();
    const requestIds = (await prisma.drugRequest.findMany({ where: { userId: { in: ids.users } }, select: { id: true } })).map((r) => r.id);
    await prisma.review.deleteMany({ where: { requestId: { in: requestIds } } });
    await prisma.drugRequest.updateMany({ where: { id: { in: requestIds } }, data: { selectedResponseId: null, selectedPharmacyId: null } });
    await prisma.pharmacyResponse.deleteMany({ where: { requestId: { in: requestIds } } });
    await prisma.notification.deleteMany({ where: { OR: [{ requestId: { in: requestIds } }, { recipientId: { in: ids.pharmacies } }] } });
    await prisma.drugRequest.deleteMany({ where: { id: { in: requestIds } } });
    await prisma.pharmacy.deleteMany({ where: { id: { in: ids.pharmacies } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.adminUser.deleteMany({ where: { id: ids.admin } });
    await prisma.$disconnect();
  });

  it("records independent offers, rejects duplicates and outsiders, and ranks them for the owner only", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);

    const first = await respond(mid, requestId, 30);
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ status: "ACTIVE", reservationMinutes: 30, request: { id: requestId, status: "RESPONDED" } });
    expect(new Date(first.body.expiresAt).getTime() - new Date(first.body.respondedAt).getTime()).toBe(30 * MINUTE);
    const stored = await prisma.drugRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(stored.status).toBe("RESPONDED");
    expect(stored.firstResponseAt?.toISOString()).toBe(first.body.respondedAt);

    // Repeat clicks return the same offer; another duration is a duplicate; 45 minutes is not offered.
    const repeat = await respond(mid, requestId, 30);
    expect(repeat.status).toBe(200);
    expect(repeat.body.id).toBe(first.body.id);
    expect((await respond(mid, requestId, 60)).body.error.code).toBe("DUPLICATE_RESPONSE");
    expect((await respond(near, requestId, 45)).status).toBe(422);
    const outside = await respond(outsider, requestId, 60);
    expect(outside.status).toBe(403);
    expect(outside.body.error.code).toBe("NOT_ELIGIBLE");

    advance(1);
    expect((await respond(near, requestId, 120)).status).toBe(201); // T13 keeps the first response time
    advance(1);
    expect((await respond(tied, requestId, 60)).status).toBe(201);
    expect((await prisma.drugRequest.findUniqueOrThrow({ where: { id: requestId } })).firstResponseAt).toEqual(stored.firstResponseAt);

    // BE-09: shortest distance, then highest rating, then earliest response (Mid and Tied tie on both).
    const ranked = await http.get(`/api/responses/request/${requestId}`).set(owner.headers);
    expect(ranked.status).toBe(200);
    expect(ranked.body.data.map((r: { pharmacy: { name: string } }) => r.pharmacy.name)).toEqual(["Near", "Mid", "Tied"]);
    expect(ranked.body.data[0].pharmacy.phone).toBeTruthy();

    const stranger = await patient();
    expect((await http.get(`/api/responses/request/${requestId}`).set(stranger.headers)).status).toBe(404);
    expect((await http.get(`/api/requests/${requestId}`).set(stranger.headers)).status).toBe(404);
    expect((await http.get(`/api/responses/request/${requestId}`).set(near.headers)).status).toBe(403);
  });

  it("expires the short offer alone, reserves the valid one and keeps the reservation deadline", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);
    const short = (await respond(mid, requestId, 30)).body;
    const long = (await respond(near, requestId, 120)).body;

    advance(31);
    const detail = await http.get(`/api/requests/${requestId}`).set(owner.headers);
    expect(detail.body.status).toBe("RESPONDED");
    expect(Object.fromEntries(detail.body.responses.map((r: { id: string; status: string }) => [r.id, r.status])))
      .toEqual({ [short.id]: "EXPIRED", [long.id]: "ACTIVE" });
    const active = await http.get("/api/responses").set(mid.headers).query({ open: "true" });
    expect(active.body.data.map((r: { id: string }) => r.id)).not.toContain(short.id);

    const expired = await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: short.id });
    expect(expired.status).toBe(409);
    expect(expired.body.error.code).toBe("RESPONSE_EXPIRED");

    const reserved = await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: long.id });
    expect(reserved.status).toBe(200);
    expect(reserved.body).toMatchObject({ status: "RESERVED", selectedResponseId: long.id, selectedPharmacyId: near.id, expiresAt: long.expiresAt });
    const again = await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: long.id });
    expect(again.status).toBe(200);

    const mine = await http.get("/api/responses").set(near.headers).query({ open: "true" });
    expect(mine.body.data.find((r: { id: string }) => r.id === long.id)).toMatchObject({ status: "SELECTED", request: { status: "RESERVED", selectedThisResponse: true } });
    // The patient cannot rate before completion; a closed request takes no more offers.
    expect((await http.post("/api/reviews").set(owner.headers).send({ requestId, rating: 5 })).body.error.code).toBe("REQUEST_NOT_COMPLETED");
    expect((await respond(tied, requestId, 60)).body.error.code).toBe("REQUEST_CLOSED");
  });

  it("completes once, accepts one rating and keeps the average on retries", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner, "Concor 5mg");
    const offer = (await respond(near, requestId, 60)).body;
    await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: offer.id });

    const completed = await http.put(`/api/requests/${requestId}/complete`).set(owner.headers);
    expect(completed.status).toBe(200);
    expect(completed.body).toMatchObject({ status: "COMPLETED", selectedPharmacyId: near.id });
    expect(completed.body.completedAt).toBeTruthy();
    expect((await http.put(`/api/requests/${requestId}/complete`).set(owner.headers)).body.status).toBe("COMPLETED");
    expect((await http.put(`/api/requests/${requestId}/cancel`).set(owner.headers)).body.error.code).toBe("REQUEST_CLOSED");

    expect((await http.post("/api/reviews").set(owner.headers).send({ requestId, rating: 6 })).status).toBe(422);
    const stranger = await patient();
    expect((await http.post("/api/reviews").set(stranger.headers).send({ requestId, rating: 4 })).status).toBe(404);
    const review = await http.post("/api/reviews").set(owner.headers).send({ requestId, rating: 4 });
    expect(review.status).toBe(201);
    expect(review.body).toMatchObject({ requestId, pharmacyId: near.id, rating: 4, comment: null });
    const retry = await http.post("/api/reviews").set(owner.headers).send({ requestId, rating: 1, comment: "changed" });
    expect(retry.status).toBe(200);
    expect(retry.body.id).toBe(review.body.id);

    const list = await http.get(`/api/reviews/pharmacy/${near.id}`).set(stranger.headers);
    expect(list.body.summary).toEqual({ averageRating: 4, reviewCount: 1 });
    expect(list.body.data[0]).not.toHaveProperty("userId");
    expect((await http.get(`/api/reviews/pharmacy/${near.id}`).set(mid.headers)).status).toBe(404);
  });

  it("cancels an open request with its reason and blocks a cancelled request's rating and offers", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);
    const cancelled = await http.put(`/api/requests/${requestId}/cancel`).set(owner.headers).send({ reason: "Found it elsewhere" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toMatchObject({ status: "CANCELLED", cancellationReason: "Found it elsewhere" });
    expect(cancelled.body.cancelledAt).toBeTruthy();
    expect((await respond(near, requestId, 30)).body.error.code).toBe("REQUEST_CLOSED");
    expect((await http.post("/api/reviews").set(owner.headers).send({ requestId, rating: 5 })).body.error.code).toBe("REQUEST_NOT_COMPLETED");
    const inbox = await http.get(`/api/pharmacy/inbox/${requestId}`).set(near.headers);
    expect(inbox.body.status).toBe("CANCELLED");
    expect((await http.get(`/api/requests/${requestId}`).set(near.headers)).body).not.toHaveProperty("cancellationReason");
  });

  it("expires a reservation at exactly its deadline, the last offer, and an unanswered request", async () => {
    const owner = await patient();
    const reservedId = await newRequest(owner);
    const offer = (await respond(near, reservedId, 30)).body;
    await http.post(`/api/requests/${reservedId}/select`).set(owner.headers).send({ responseId: offer.id });
    shift = new Date(offer.expiresAt).getTime() - Date.now(); // the boundary instant, before any job runs
    const late = await http.put(`/api/requests/${reservedId}/complete`).set(owner.headers);
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe("RESERVATION_EXPIRED");
    const after = await prisma.drugRequest.findUniqueOrThrow({ where: { id: reservedId } });
    expect(after).toMatchObject({ status: "EXPIRED", completedAt: null });
    expect(after.expiredAt).toBeTruthy();
    shift = 0;

    // The job is global, so these cases backdate their own rows and run it at real time: other suites
    // writing to the same database in parallel are never expired by a shifted clock.
    const lastOfferId = await newRequest(owner);
    const lastOffer = (await respond(mid, lastOfferId, 30)).body;
    await prisma.pharmacyResponse.update({ where: { id: lastOffer.id }, data: { expiresAt: new Date(Date.now() - MINUTE) } });
    expect(await expireDue(new Date())).toBeGreaterThanOrEqual(1);
    const lastOfferRow = await prisma.drugRequest.findUniqueOrThrow({ where: { id: lastOfferId }, include: { responses: true } });
    expect(lastOfferRow.status).toBe("EXPIRED");
    expect(lastOfferRow.responses[0].status).toBe("EXPIRED");
    expect((await respond(near, lastOfferId, 60)).body.error.code).toBe("REQUEST_CLOSED"); // DEC-08

    const unanswered = await newRequest(owner);
    await prisma.drugRequest.update({ where: { id: unanswered }, data: { createdAt: new Date(Date.now() - (24 * 60 + 1) * MINUTE) } });
    await expireDue(new Date());
    expect((await prisma.drugRequest.findUniqueOrThrow({ where: { id: unanswered } })).status).toBe("EXPIRED");
  });

  it("withdraws an unselected offer, keeps it for the admin and reopens the request when it was the last", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);
    const offer = (await respond(tied, requestId, 60)).body;
    expect((await http.delete(`/api/responses/${offer.id}`).set(near.headers)).status).toBe(404);
    expect((await http.delete(`/api/responses/${offer.id}`).set(tied.headers)).status).toBe(204);
    expect((await prisma.drugRequest.findUniqueOrThrow({ where: { id: requestId } })).status).toBe("PENDING");
    expect((await http.delete(`/api/responses/${offer.id}`).set(tied.headers)).body.error.code).toBe("INVALID_STATE");
    expect((await respond(tied, requestId, 60)).body.error.code).toBe("DUPLICATE_RESPONSE");

    expect((await http.get(`/api/requests/${requestId}`).set(owner.headers)).body.responses).toEqual([]);
    const adminView = await http.get(`/api/admin/requests/${requestId}`).set(admin);
    expect(adminView.body.responses[0]).toMatchObject({ id: offer.id, status: "WITHDRAWN" });

    const selected = (await respond(near, requestId, 60)).body;
    await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: selected.id });
    expect((await http.delete(`/api/responses/${selected.id}`).set(near.headers)).body.error.code).toBe("INVALID_STATE");
  });

  it("rejects completion before selection and lets exactly one of two racing selections win", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);
    const a = (await respond(near, requestId, 60)).body;
    const b = (await respond(mid, requestId, 120)).body;
    const early = await http.put(`/api/requests/${requestId}/complete`).set(owner.headers);
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe("INVALID_STATE");

    const [first, second] = await Promise.all([
      http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: a.id }),
      http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: b.id }),
    ]);
    const winners = [first, second].filter((r) => r.status === 200);
    expect(winners).toHaveLength(1);
    expect([first, second].find((r) => r.status !== 200)!.body.error.code).toBe("REQUEST_CLOSED");
    const final = await prisma.drugRequest.findUniqueOrThrow({ where: { id: requestId } });
    const selected = await prisma.pharmacyResponse.findMany({ where: { requestId, isSelected: true } });
    expect(selected).toHaveLength(1);
    expect(final).toMatchObject({ status: "RESERVED", selectedResponseId: selected[0].id, selectedPharmacyId: selected[0].pharmacyId });
  });

  it("settles concurrent completion and cancellation to one consistent final state", async () => {
    const owner = await patient();
    const requestId = await newRequest(owner);
    const offer = (await respond(near, requestId, 60)).body;
    await http.post(`/api/requests/${requestId}/select`).set(owner.headers).send({ responseId: offer.id });
    const [complete, cancel] = await Promise.all([
      http.put(`/api/requests/${requestId}/complete`).set(owner.headers),
      http.put(`/api/requests/${requestId}/cancel`).set(owner.headers),
    ]);
    expect([complete.status, cancel.status].filter((s) => s === 200)).toHaveLength(1);
    const final = await prisma.drugRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(["COMPLETED", "CANCELLED"]).toContain(final.status);
    expect(Boolean(final.completedAt) !== Boolean(final.cancelledAt)).toBe(true);
  });
});
