import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const setup = vi.hoisted(() => {
  const aiPort = 20_000 + Math.floor(Math.random() * 20_000);
  process.env.SMTP_HOST = "test-mail.invalid";
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiPort}`;
  process.env.AI_TIMEOUT_MS = "2000";
  process.env.DELIVERY_RETRY_SECONDS = "0";
  return { aiPort, sendMail: vi.fn(), sendPush: vi.fn() };
});
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: setup.sendMail }) } }));
vi.mock("../src/modules/distribution/push.js", () => ({ pushConfigured: () => true, sendPush: setup.sendPush }));

const uploadDir = mkdtempSync(path.join(tmpdir(), "pf-uploads-"));
process.env.UPLOAD_DIR = uploadDir;

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { retryFailedDeliveries, settleDeliveries } = await import("../src/modules/distribution/distribution.js");

const http = request(createApp());
const run = randomUUID().slice(0, 8);
const password = "Test-Pass-689";
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
// About 10 km north of the Sohag service-area center and away from the seeded pharmacies.
const point = { latitude: 26.65, longitude: 31.7 };
const offset = (meters: number) => ({ latitude: point.latitude + meters / 111_320, longitude: point.longitude });
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

let aiMode: "ok" | "down" = "ok";
const ai: Server = createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => { raw += chunk; });
  req.on("end", () => {
    if (aiMode === "down") { res.writeHead(500).end(); return; }
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url === "/correct") {
      res.end(JSON.stringify({ suggestions: [{ name: `Zzq${run} 500mg`, score: 0.93 }, { name: "Not In Dictionary", score: 0.4 }] }));
    } else {
      res.end(JSON.stringify({ text: `Rx\nZzq${run} 50mg\ntwice daily`, names: [{ name: `zzq${run}  500MG`, score: 0.88 }] }));
    }
  });
});

const ids = { pharmacies: [] as string[], users: [] as string[], admin: "", dictionary: "" };
const schedule = (open: boolean) => Array.from({ length: 7 }, (_, dayOfWeek) => open
  ? { dayOfWeek, isClosed: false, openingTime: new Date("1970-01-01T00:00:00Z"), closingTime: new Date("1970-01-01T00:00:00Z"), closesNextDay: true }
  : { dayOfWeek, isClosed: true, openingTime: null, closingTime: null, closesNextDay: false });

async function pharmacy(name: string, place: { latitude: number; longitude: number }, options: { active?: boolean; complete?: boolean; open?: boolean } = {}) {
  const tag = randomUUID().slice(0, 8);
  const row = await prisma.pharmacy.create({ data: {
    name, email: `ph-${tag}@example.test`, phone: "+2012" + String(Math.floor(10_000_000 + Math.random() * 89_999_999)),
    passwordHash: await bcrypt.hash(password, 4), address: "Sohag", ...place,
    isActive: options.active ?? true, profileCompletedAt: options.complete === false ? null : new Date(),
    schedule: { create: schedule(options.open ?? true) },
  } });
  ids.pharmacies.push(row.id);
  return row;
}

async function patient() {
  const email = `patient-${randomUUID().slice(0, 8)}@example.test`;
  const res = await http.post("/api/auth/register").send({ email, fullName: "Test patient", password });
  ids.users.push(res.body.user.id);
  return { id: res.body.user.id as string, headers: auth(res.body.accessToken) };
}

const signIn = async (email: string) => auth((await http.post("/api/auth/login").send({ email, password })).body.accessToken);

// This suite writes real rows and must be pointed at a migrated, disposable PostgreSQL database.
describe.runIf(process.env.RUN_REQUEST_INTEGRATION === "1")("requests, prescriptions and distribution", () => {
  beforeAll(async () => {
    await new Promise<void>((resolve) => ai.listen(setup.aiPort, "127.0.0.1", resolve));
    ids.dictionary = (await prisma.drugDictionary.create({
      data: { drugName: `Zzq${run} 500mg`, normalizedName: `zzq${run} 500mg`, source: "test" },
    })).id;
    const admin = await prisma.adminUser.create({ data: {
      email: `admin-${run}@example.test`, fullName: "Test admin", passwordHash: await bcrypt.hash(password, 4), role: "SUPPORT",
    } });
    ids.admin = admin.id;
  });

  afterAll(async () => {
    await settleDeliveries();
    const requestIds = (await prisma.drugRequest.findMany({ where: { userId: { in: ids.users } }, select: { id: true } })).map((r) => r.id);
    await prisma.notification.deleteMany({ where: { OR: [{ requestId: { in: requestIds } }, { recipientId: { in: ids.pharmacies } }] } });
    await prisma.drugRequest.deleteMany({ where: { id: { in: requestIds } } });
    await prisma.deviceToken.deleteMany({ where: { ownerId: { in: ids.pharmacies } } });
    await prisma.pharmacy.deleteMany({ where: { id: { in: ids.pharmacies } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.adminUser.deleteMany({ where: { id: ids.admin } });
    await prisma.drugDictionary.deleteMany({ where: { id: ids.dictionary } });
    await prisma.$disconnect();
    ai.close();
    rmSync(uploadDir, { recursive: true, force: true });
  });

  it("searches the dictionary and corrects names through the AI service, failing clearly when it is down", async () => {
    const { headers } = await patient();
    const search = await http.get("/api/drugs/search").set(headers).query({ q: `ZZQ${run}` });
    expect(search.status).toBe(200);
    expect(search.body.data[0]).toMatchObject({ drugId: ids.dictionary, displayName: `Zzq${run} 500mg` });
    expect(search.body.data[0].score).toBeGreaterThan(0.8);
    expect((await http.get("/api/drugs/search").set(headers).query({ q: "z" })).status).toBe(422);

    const corrected = await http.post("/api/drugs/correct").set(headers).send({ drugName: `Zzq${run} 50mg` });
    expect(corrected.body).toEqual({
      input: `Zzq${run} 50mg`,
      suggestions: [{ drugId: ids.dictionary, displayName: `Zzq${run} 500mg`, normalizedName: `zzq${run} 500mg`, score: 0.93 }],
    });
    aiMode = "down";
    const down = await http.post("/api/drugs/correct").set(headers).send({ drugName: "Panadol" });
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe("AI_UNAVAILABLE");
    aiMode = "ok";
  });

  it("creates a request once per patient key, distributes it to eligible pharmacies and retries only the failed channel", async () => {
    const near = await pharmacy("Near", offset(400));
    const suspended = await pharmacy("Suspended", offset(600), { active: false });
    const far = await pharmacy("Far", offset(8_000));
    const incomplete = await pharmacy("Incomplete", offset(300), { complete: false });
    const closed = await pharmacy("Closed", offset(500), { open: false });
    await prisma.deviceToken.create({ data: { ownerType: "PHARMACY", ownerId: near.id, token: `token-${run}`, platform: "WEB" } });

    const owner = await patient();
    const other = await patient();
    const key = `key-${run}`;
    setup.sendMail.mockReset().mockRejectedValueOnce(new Error("Simulated SMTP outage")).mockResolvedValue({ accepted: ["x"] });
    setup.sendPush.mockReset().mockResolvedValue(true);

    const body = { drugName: `Zzq${run} 500mg`, originalDrugName: `zzq${run} 50mg`, location: point };
    const created = await http.post("/api/requests").set(owner.headers).set("Idempotency-Key", key).send(body);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      status: "PENDING", drugName: `Zzq${run} 500mg`, originalDrugName: `zzq${run} 50mg`, location: point, responses: [],
    });
    const requestId: string = created.body.id;
    await settleDeliveries();

    const recipients = await prisma.requestRecipient.findMany({ where: { requestId } });
    expect(recipients.map((r) => r.pharmacyId)).toEqual([near.id]);
    expect(recipients[0].distanceMeters).toBeGreaterThan(350);
    expect(recipients[0].distanceMeters).toBeLessThan(450);
    const sent = await prisma.notification.findMany({ where: { requestId }, orderBy: { channel: "asc" } });
    expect(sent.map((n) => [n.recipientId, n.channel, n.status])).toEqual([[near.id, "PUSH", "SENT"], [near.id, "EMAIL", "FAILED"]]);
    expect(sent[0].body).not.toContain(`Zzq${run}`);

    const replay = await http.post("/api/requests").set(owner.headers).set("Idempotency-Key", key).send(body);
    expect(replay.status).toBe(200);
    expect(replay.body.id).toBe(requestId);
    await settleDeliveries();
    await retryFailedDeliveries();
    await settleDeliveries();
    const after = await prisma.notification.findMany({ where: { requestId } });
    expect(after.every((n) => n.status === "SENT")).toBe(true);
    expect(after.find((n) => n.channel === "EMAIL")!.attempts).toBe(2);
    expect(setup.sendPush).toHaveBeenCalledTimes(1);
    expect(await prisma.requestRecipient.count({ where: { requestId } })).toBe(1);
    // Other open requests may also be retried. Both attempts must point to this request.
    expect(setup.sendMail.mock.calls.filter(([mail]) => mail.text.includes(`/pharmacy/inbox/${requestId}`))).toHaveLength(2);

    const otherKey = await http.post("/api/requests").set(other.headers).set("Idempotency-Key", key).send(body);
    expect(otherKey.status).toBe(201);
    expect(otherKey.body.id).not.toBe(requestId);

    const outside = await http.post("/api/requests").set(owner.headers).send({ ...body, location: { latitude: 30.04, longitude: 31.24 } });
    expect(outside.status).toBe(422);
    expect(outside.body.error.details[0].field).toBe("location");

    // Reads: owner, other patient, recipient pharmacy, non-recipient pharmacy and admin.
    const list = await http.get("/api/requests").set(owner.headers);
    expect(list.body.data[0]).toMatchObject({ id: requestId, status: "PENDING", responseCount: 0, activeResponseCount: 0 });
    expect((await http.get(`/api/requests/${requestId}`).set(owner.headers)).status).toBe(200);
    expect((await http.get(`/api/requests/${requestId}`).set(other.headers)).status).toBe(404);
    expect((await http.get("/api/requests/not-a-uuid").set(owner.headers)).status).toBe(404);

    const nearHeaders = await signIn(near.email);
    const farHeaders = await signIn(far.email);
    const asPharmacy = await http.get(`/api/requests/${requestId}`).set(nearHeaders);
    expect(asPharmacy.status).toBe(200);
    expect(asPharmacy.body).not.toHaveProperty("location");
    expect((await http.get(`/api/requests/${requestId}`).set(farHeaders)).status).toBe(404);

    const inbox = await http.get("/api/pharmacy/inbox").set(nearHeaders);
    expect(inbox.status).toBe(200);
    // Newest first: the other patient's request reached the same pharmacy after this one.
    expect(inbox.body.data.map((item: { requestId: string }) => item.requestId)).toEqual([otherKey.body.id, requestId]);
    expect(inbox.body.data[1]).toEqual(expect.objectContaining({
      requestId, drugName: `Zzq${run} 500mg`, status: "PENDING", hasImage: false, myResponse: null, patientArea: null,
      distanceMeters: recipients[0].distanceMeters,
    }));
    const firstPage = await http.get("/api/pharmacy/inbox").set(nearHeaders).query({ limit: 1 });
    expect(firstPage.body.pageInfo.hasMore).toBe(true);
    const secondPage = await http.get("/api/pharmacy/inbox").set(nearHeaders).query({ limit: 1, cursor: firstPage.body.pageInfo.nextCursor });
    expect(secondPage.body.data.map((item: { requestId: string }) => item.requestId)).toEqual([requestId]);
    expect(JSON.stringify(inbox.body)).not.toContain(owner.id);
    expect((await http.get("/api/pharmacy/inbox").set(nearHeaders).query({ responded: "true" })).body.data).toEqual([]);
    expect((await http.get("/api/pharmacy/inbox").set(farHeaders)).body.data).toEqual([]);
    for (const quiet of [suspended, incomplete, closed]) {
      expect(await prisma.requestRecipient.count({ where: { pharmacyId: quiet.id } })).toBe(0);
    }

    const feed = "/api/pharmacy/notifications";
    const notices = await http.get(feed).set(nearHeaders);
    expect(notices.body.unreadCount).toBe(2);
    expect(notices.body.data).toHaveLength(2);
    expect((await http.get(feed).set(farHeaders)).body.data).toEqual([]);
    expect((await http.put(feed + "/read").set(owner.headers)).status).toBe(403);
    const detail = await http.get(`/api/pharmacy/inbox/${requestId}`).set(nearHeaders);
    expect(detail.body).toMatchObject({ requestId, originalDrugName: `zzq${run} 50mg`, imageUrl: null, allowedDurations: [30, 60, 120, 240, 1440] });
    expect(detail.body).not.toHaveProperty("otherResponseCount");
    expect(await prisma.notification.count({ where: { requestId, isRead: false } })).toBe(0);
    expect((await http.get(feed + "?unread=true").set(nearHeaders)).body.data).toHaveLength(1);
    await http.put(feed + "/read").set(farHeaders).expect(204);
    expect((await http.get(feed).set(nearHeaders)).body.unreadCount).toBe(1);
    await http.put(feed + "/read").set(nearHeaders).expect(204);
    expect((await http.get(feed).set(nearHeaders)).body.unreadCount).toBe(0);
    expect((await http.get(`/api/pharmacy/inbox/${requestId}`).set(farHeaders)).status).toBe(404);
    expect((await http.get("/api/pharmacy/inbox").set(owner.headers)).status).toBe(403);

    const admin = await signIn(`admin-${run}@example.test`);
    const found = await http.get("/api/admin/requests").set(admin).query({ q: requestId });
    expect(found.body.data).toEqual([expect.objectContaining({ id: requestId, status: "PENDING" })]);
    const byName = await http.get("/api/admin/requests").set(admin).query({ q: `zzq${run}`, status: "PENDING" });
    expect(byName.body.data.map((r: { id: string }) => r.id).sort()).toEqual([requestId, otherKey.body.id].sort());
    const empty = await http.get("/api/admin/requests").set(admin).query({ q: `zzq${run}`, status: "COMPLETED" });
    expect(empty.body.data).toEqual([]);
    const adminDetail = await http.get(`/api/admin/requests/${requestId}`).set(admin);
    expect(adminDetail.body).toMatchObject({ id: requestId, location: point, responses: [], review: null });
    expect((await http.get(`/api/admin/requests/${randomUUID()}`).set(admin)).status).toBe(404);
    expect((await http.get("/api/admin/requests").set(nearHeaders)).status).toBe(403);
  });

  it("accepts a prescription image, keeps it owned by the patient and validates type and size", async () => {
    const owner = await patient();
    const other = await patient();
    const ocr = await http.post("/api/ocr").set(owner.headers).attach("image", png, "rx.png");
    expect(ocr.status).toBe(200);
    expect(ocr.body).toMatchObject({ text: expect.stringContaining("twice daily"), imageUrl: null, warning: null });
    expect(ocr.body.suggestions).toEqual([expect.objectContaining({ drugId: ids.dictionary, score: 0.88 })]);
    expect(ocr.body.imagePublicId).toMatch(/^local\//);

    const body = { drugName: `Zzq${run} 500mg`, location: point, imagePublicId: ocr.body.imagePublicId };
    const stolen = await http.post("/api/requests").set(other.headers).send(body);
    expect(stolen.status).toBe(422);
    expect(stolen.body.error.details[0].field).toBe("imagePublicId");
    const attached = await http.post("/api/requests").set(owner.headers).send(body);
    expect(attached.status).toBe(201);
    expect((await http.post("/api/requests").set(owner.headers).send(body)).status).toBe(422);
    expect((await http.post("/api/requests").set(owner.headers).send({ ...body, imagePublicId: undefined, imageUrl: "https://evil.test/x.jpg" })).status).toBe(422);

    const text = await http.post("/api/ocr").set(owner.headers).attach("image", Buffer.from("not an image"), "rx.png");
    expect(text.status).toBe(415);
    expect(text.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    const large = await http.post("/api/ocr").set(owner.headers).attach("image", Buffer.alloc(8 * 1024 * 1024 + 1), "rx.jpg");
    expect(large.status).toBe(413);
    expect(large.body.error.code).toBe("FILE_TOO_LARGE");
    aiMode = "down";
    const down = await http.post("/api/ocr").set(owner.headers).attach("image", png, "rx.png");
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe("AI_UNAVAILABLE");
    aiMode = "ok";
    expect(await prisma.prescriptionUpload.count({ where: { userId: owner.id } })).toBe(1);
  });

  it("retries failed storage cleanup and preserves open requests", async () => {
    const { cleanupUploads } = await import("../src/modules/drugs/cleanup.js");
    const owner = await patient();
    const upload = async () => (await http.post("/api/ocr").set(owner.headers).attach("image", png, "test.png")).body.imagePublicId;
    const unused = await upload();
    const used = await upload();
    const body = { drugName: "Test", location: point, imagePublicId: used };
    const created = await http.post("/api/requests").set(owner.headers).send(body).expect(201);
    const later = Date.now() + 2 * 86400000;
    const lookup = (publicId: string) => prisma.prescriptionUpload.findUnique({ where: { publicId } });
    await cleanupUploads(later, 1, 1, async () => { throw Error("offline"); });
    expect((await lookup(unused))?.deletingAt).toBeTruthy();
    expect((await lookup(used))?.deletingAt).toBeNull();
    await http.post("/api/requests").set(owner.headers).send({...body, imagePublicId:unused}).expect(422);
    await http.put("/api/requests/" + created.body.id + "/cancel").set(owner.headers).send({}).expect(200);
    await cleanupUploads(later, 1, 1);
    expect(await lookup(unused)).toBeNull();
    expect(await lookup(used)).toBeNull();
    expect((await prisma.drugRequest.findUniqueOrThrow({ where:{ id:created.body.id } })).imagePublicId).toBeNull();
  });

  it("registers device tokens per owner and removes only the caller's token", async () => {
    const owner = await patient();
    const other = await patient();
    const token = `device-${run}`;
    const registered = await http.post("/api/devices/tokens").set(owner.headers).send({ token, platform: "ANDROID" });
    expect(registered.status).toBe(201);
    expect(registered.body).toMatchObject({ ownerType: "USER", ownerId: owner.id, platform: "ANDROID" });
    expect((await http.delete(`/api/devices/tokens/${token}`).set(other.headers)).status).toBe(404);
    expect((await http.delete(`/api/devices/tokens/${token}`).set(owner.headers)).status).toBe(204);
  });
});
