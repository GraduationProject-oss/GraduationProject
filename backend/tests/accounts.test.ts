import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

const sendMail = vi.hoisted(() => {
  process.env.SMTP_HOST = "test-mail.invalid";
  return vi.fn();
});
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

const app = createApp();
const http = request(app);
const suffix = randomUUID();
const emails = {
  admin: `admin-${suffix}@example.test`,
  support: `support-${suffix}@example.test`,
  patient: `patient-${suffix}@example.test`,
  pharmacy: `pharmacy-${suffix}@example.test`,
};
const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });
const password = "Test-Pass-689";

// This suite writes real rows and must be pointed at a migrated, disposable PostgreSQL database.
describe.runIf(process.env.RUN_ACCOUNT_INTEGRATION === "1")("accounts and pharmacy onboarding", () => {
  it("accepts an email reset once and revokes existing sessions", async () => {
    const email = "recover-" + suffix + "@example.test";
    try {
      const session = await http.post("/api/auth/register").send({email,password,fullName:"Sample patient"}).expect(201);
      sendMail.mockResolvedValueOnce({accepted:[email]});
      await http.post("/api/auth/recovery").send({email}).expect(202);
      const token = sendMail.mock.calls.at(-1)![0].text.slice(-48);
      const body = {email,token,password:"New-Password-123"};
      await http.post("/api/auth/recovery/confirm").send(body).expect(204);
      await http.post("/api/auth/recovery/confirm").send(body).expect(401);
      await http.get("/api/users/profile").set(auth(session.body.accessToken)).expect(401);
      await http.post("/api/auth/login").send({email,password:body.password}).expect(200);
    } finally { await prisma.user.deleteMany({where:{email}}); }
  });

  const phone = "+2010" + String(Math.floor(10_000_000 + Math.random() * 90_000_000));
  let pharmacyId: string | undefined;

  afterAll(async () => {
    if (pharmacyId) {
      await prisma.notification.deleteMany({ where: { recipientType: "PHARMACY", recipientId: pharmacyId } });
      await prisma.pharmacy.deleteMany({ where: { id: pharmacyId } });
    }
    await prisma.user.deleteMany({ where: { email: emails.patient } });
    await prisma.adminUser.deleteMany({ where: { email: { in: [emails.admin, emails.support] } } });
    await prisma.$disconnect();
  });

  it("normalizes cross-role identifiers, rotates tokens and revokes logged-out sessions", async () => {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.adminUser.create({ data: { email: emails.admin, fullName: "Test admin", passwordHash, role: "ADMIN" } });
    const collision = await http.post("/api/auth/register").send({
      email: emails.admin.toUpperCase(), fullName: "Duplicate", password,
    });
    expect(collision.status).toBe(409);
    expect(collision.body.error.code).toBe("DUPLICATE_IDENTIFIER");
    const registered = await http.post("/api/auth/register").send({
      email: emails.patient, phone: "0" + phone.slice(3), fullName: "Test patient", password,
    });
    expect(registered.status).toBe(201);
    expect((await http.post("/api/auth/login").send({ email: emails.patient.toUpperCase(), password })).status).toBe(200);
    const login = await http.post("/api/auth/login").send({ phone, password });
    expect(login.status).toBe(200);
    const attempts = await Promise.all([
      http.post("/api/auth/refresh").send({ refreshToken: login.body.refreshToken }),
      http.post("/api/auth/refresh").send({ refreshToken: login.body.refreshToken }),
    ]);
    expect(attempts.map((result) => result.status).sort()).toEqual([200, 401]);
    const rotated = attempts.find((result) => result.status === 200)!.body;
    expect((await http.get("/api/users/profile").set(auth(rotated.accessToken))).body.phone).toBe(phone);
    expect((await http.post("/api/auth/logout").set(auth(rotated.accessToken))).status).toBe(204);
    expect((await http.post("/api/auth/refresh").send({ refreshToken: rotated.refreshToken })).status).toBe(401);
    expect((await http.get("/api/users/profile").set(auth(rotated.accessToken))).status).toBe(401);

    const admin = await http.post("/api/auth/login").send({ email: emails.admin, password });
    const found = await http.get("/api/admin/users").set(auth(admin.body.accessToken)).query({ q: emails.patient });
    expect(found.body.data).toEqual([expect.objectContaining({ id: registered.body.user.id, email: emails.patient })]);
    const statusPath = `/api/admin/users/${registered.body.user.id}/status`;
    expect((await http.patch(statusPath).set(auth(admin.body.accessToken)).send({ isActive: false })).status).toBe(200);
    expect((await http.get("/api/users/profile").set(auth(registered.body.accessToken))).status).toBe(401);
    expect((await http.patch(statusPath).set(auth(admin.body.accessToken)).send({ isActive: true })).status).toBe(200);
    expect((await http.post("/api/auth/login").send({ phone, password })).status).toBe(200);
  });

  it("records delivery failure and retries, enforces onboarding, and saves a valid weekly schedule atomically", async () => {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.adminUser.upsert({
      where: { email: emails.admin }, update: {},
      create: { email: emails.admin, fullName: "Test admin", passwordHash, role: "ADMIN" },
    });
    await prisma.adminUser.create({ data: { email: emails.support, fullName: "Test support", passwordHash, role: "SUPPORT" } });
    const signIn = (email: string, secret = password) => http.post("/api/auth/login").send({ email, password: secret });
    const admin = auth((await signIn(emails.admin)).body.accessToken);
    const support = auth((await signIn(emails.support)).body.accessToken);
    const body = { email: emails.pharmacy, name: "Test pharmacy", phone: phone.replace("+2010", "+2011") };
    expect((await http.get("/api/admin/pharmacies").set(support)).status).toBe(200);
    expect((await http.post("/api/admin/pharmacies").set(support).send(body)).status).toBe(403);
    sendMail.mockRejectedValueOnce(new Error("Simulated email failure"));
    const created = await http.post("/api/admin/pharmacies").set(admin).send(body);
    expect(created.status).toBe(201);
    pharmacyId = created.body.id;
    expect(created.body).toMatchObject({ profileSetupRequired: true, address: null, latitude: null, credentialsDelivery: { status: "FAILED" } });
    expect(created.body).not.toHaveProperty("passwordHash");

    sendMail.mockResolvedValueOnce({ accepted: [emails.pharmacy] });
    const retry = await http.post(`/api/admin/pharmacies/${pharmacyId}/credentials`).set(admin);
    expect(retry.body.status).toBe("SENT");
    const message = sendMail.mock.calls.at(-1)![0] as { text: string };
    const initialPassword = message.text.match(/: ([\w-]{24})\n/)![1];
    const login = await signIn(emails.pharmacy, initialPassword);
    expect(login.body.user.mustChangePassword).toBe(true);
    const pharmacy = auth(login.body.accessToken);
    expect((await http.get("/api/admin/pharmacies").set(pharmacy)).status).toBe(403);
    expect((await http.get("/api/pharmacy/profile").set(pharmacy)).body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");
    expect((await http.put("/api/auth/password").set(pharmacy).send({ password })).status).toBe(200);
    expect((await signIn(emails.pharmacy, initialPassword)).status).toBe(401);

    const schedule = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, isClosed: dayOfWeek === 5, openingTime: "09:00", closingTime: dayOfWeek === 6 ? "02:00" : "23:00",
      closesNextDay: dayOfWeek === 6,
    }));
    const profile = { address: "Sohag", latitude: 26.5591, longitude: 31.6957, schedule };
    const invalid = await http.put("/api/pharmacy/profile").set(pharmacy).send({
      ...profile, schedule: schedule.map((day) => ({ ...day, dayOfWeek: 0 })),
    });
    expect(invalid.status).toBe(422);
    const missingTime = await http.put("/api/pharmacy/schedule").set(pharmacy).send({
      days: schedule.map((day) => day.dayOfWeek === 0 ? { ...day, openingTime: null } : day),
    });
    expect(missingTime.status).toBe(422);
    expect((await http.get("/api/pharmacy/profile").set(pharmacy)).body.address).toBeNull();
    expect((await http.put("/api/pharmacy/profile").set(pharmacy).send(profile)).status).toBe(200);
    const saved = await http.get("/api/pharmacy/profile").set(pharmacy);
    expect(saved.body).toMatchObject({ address: "Sohag", latitude: 26.5591, profileSetupRequired: false });
    expect(saved.body.schedule[5]).toMatchObject({ isClosed: true, closingTime: null });
    expect(saved.body.schedule[6]).toMatchObject({ closesNextDay: true, closingTime: "02:00" });

    const statusUrl = `/api/admin/pharmacies/${pharmacyId}/status`;
    expect((await http.patch(statusUrl).set(admin).send({ isActive: false })).status).toBe(200);
    expect((await http.get("/api/pharmacy/profile").set(pharmacy)).status).toBe(401);
    expect((await signIn(emails.pharmacy)).body.error.code).toBe("ACCOUNT_SUSPENDED");
    expect((await http.patch(statusUrl).set(admin).send({ isActive: true })).status).toBe(200);
    expect((await signIn(emails.pharmacy)).status).toBe(200);
  });
});
