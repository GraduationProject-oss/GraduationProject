import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const setup = vi.hoisted(() => {
  process.env.SMTP_HOST = "test-mail.invalid";
  process.env.WEB_PROXY_SECRET = "test-only-proxy-secret-0123456789abcdef";
  return { sendMail: vi.fn() };
});
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: setup.sendMail }) } }));

import type { Request } from "express";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { clientKey } from "../src/utils/clientIp.js";

describe("rate-limit key", () => {
  const from = (headers: Record<string, string>) =>
    clientKey({ ip: "203.0.113.1", get: (name: string) => headers[name] } as unknown as Request);
  const secret = "test-only-proxy-secret-0123456789abcdef";

  it("uses the forwarded address only with the shared secret", () => {
    expect(from({ "x-pf-client-ip": "198.51.100.7", "x-pf-proxy-secret": secret })).toBe("198.51.100.7");
    expect(from({ "x-pf-client-ip": "198.51.100.7", "x-pf-proxy-secret": "wrong" })).toBe("203.0.113.1");
    expect(from({ "x-pf-client-ip": "198.51.100.7" })).toBe("203.0.113.1");
    expect(from({ "x-pf-client-ip": "not-an-address", "x-pf-proxy-secret": secret })).toBe("203.0.113.1");
  });
});

// Writes real rows: needs a migrated, disposable PostgreSQL database.
describe.runIf(process.env.RUN_ACCOUNT_INTEGRATION === "1")("staff passwords and the admin team", () => {
  const http = request(createApp());
  const id = randomUUID();
  const mail = (name: string) => `${name}-${id}@example.test`;
  const old = "Old-Password-1";
  const next = "New-Password-2";
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = (email: string, password: string) => http.post("/api/auth/login").send({ email, password });
  const tokenFor = async (email: string, password = old) => bearer((await login(email, password).expect(200)).body.accessToken);
  /** The fragment of the last emailed dashboard link. */
  const link = () => {
    const url = new URL((setup.sendMail.mock.calls.at(-1)![0].text as string).split("\n")[1]!);
    expect(url.pathname + url.search).toBe("/reset-password");
    return Object.fromEntries(new URLSearchParams(url.hash.slice(1))) as { email: string; token: string };
  };

  beforeAll(async () => {
    setup.sendMail.mockResolvedValue({ accepted: ["x"] });
    const passwordHash = await bcrypt.hash(old, 4);
    await prisma.adminUser.createMany({ data: [
      { email: mail("root"), fullName: "Root", role: "SUPER_ADMIN", passwordHash },
      { email: mail("second"), fullName: "Second", role: "SUPER_ADMIN", passwordHash },
      { email: mail("plain"), fullName: "Plain", role: "ADMIN", passwordHash },
    ] });
    await prisma.pharmacy.create({ data: {
      email: mail("pharmacy"), name: "Pharmacy", phone: "+2015" + String(Math.floor(10_000_000 + Math.random() * 90_000_000)),
      passwordHash, mustChangePassword: true,
    } });
  });
  afterAll(async () => {
    await prisma.adminUser.deleteMany({ where: { email: { endsWith: `${id}@example.test` } } });
    await prisma.pharmacy.deleteMany({ where: { email: mail("pharmacy") } });
    await prisma.$disconnect();
  });

  it("recovers a pharmacy account by emailed link, once, and revokes its sessions", async () => {
    const session = await tokenFor(mail("pharmacy"));
    await http.post("/api/auth/recovery").send({ email: mail("pharmacy").toUpperCase() }).expect(202);
    const code = link();
    const sent = setup.sendMail.mock.calls.length;
    await http.post("/api/auth/recovery").send({ email: mail("pharmacy") }).expect(202);
    expect(setup.sendMail).toHaveBeenCalledTimes(sent);

    const weak = await http.post("/api/auth/recovery/confirm").send({ ...code, password: "weakpassword" }).expect(422);
    expect(weak.body.error.details[0].field).toBe("password");
    await http.post("/api/auth/recovery/confirm").send({ ...code, token: "0".repeat(48), password: "weakpassword" }).expect(401);
    await http.post("/api/auth/recovery/confirm").send({ ...code, password: next }).expect(204);
    await http.post("/api/auth/recovery/confirm").send({ ...code, password: next }).expect(401);
    await http.get("/api/auth/session").set(session).expect(401);
    await login(mail("pharmacy"), old).expect(401);
    expect((await login(mail("pharmacy"), next).expect(200)).body.user.mustChangePassword).toBe(false);
  });

  it("does not reveal unknown accounts and drops a code whose email failed", async () => {
    const sent = setup.sendMail.mock.calls.length;
    await http.post("/api/auth/recovery").send({ email: mail("nobody") }).expect(202);
    expect(setup.sendMail).toHaveBeenCalledTimes(sent);
    setup.sendMail.mockRejectedValueOnce(new Error("Simulated outage"));
    await http.post("/api/auth/recovery").send({ email: mail("plain") }).expect(202);
    await vi.waitFor(async () => expect((await prisma.adminUser.findUniqueOrThrow({ where: { email: mail("plain") } })).resetHash).toBeNull());
  });

  it("changes a password only with the current one and keeps the caller signed in", async () => {
    const [here, elsewhere] = [await tokenFor(mail("plain")), await tokenFor(mail("plain"))];
    const change = (body: object) => http.put("/api/auth/password").set(here).send(body);
    expect((await change({ password: next }).expect(422)).body.error.details[0].field).toBe("currentPassword");
    await change({ password: next, currentPassword: "wrong" }).expect(422);
    await change({ password: "short1", currentPassword: old }).expect(422);
    await change({ password: old, currentPassword: old }).expect(422);
    await change({ password: next, currentPassword: old }).expect(200);
    await http.get("/api/auth/session").set(here).expect(200);
    await http.get("/api/auth/session").set(elsewhere).expect(401);
    await login(mail("plain"), next).expect(200);
  });

  it("lets only a super admin manage the team", async () => {
    const root = await tokenFor(mail("root"));
    const plain = await tokenFor(mail("plain"), next);
    await http.get("/api/admin/admins").set(plain).expect(403);
    const body = { email: mail("invited"), fullName: "Invited", role: "SUPPORT" };
    await http.post("/api/admin/admins").set(plain).send(body).expect(403);

    const created = await http.post("/api/admin/admins").set(root).send(body).expect(201);
    expect(created.body).toMatchObject({ role: "SUPPORT", isActive: true, invitation: { status: "SENT" } });
    expect(created.body).not.toHaveProperty("passwordHash");
    await http.post("/api/admin/admins").set(root).send(body).expect(409);
    await http.post("/api/auth/recovery/confirm").send({ ...link(), password: next }).expect(204);
    const invited = await tokenFor(mail("invited"), next);

    const path = `/api/admin/admins/${created.body.id}`;
    await http.patch(path).set(root).send({ role: "ADMIN" }).expect(200);
    expect((await http.get("/api/auth/session").set(invited)).body.adminRole).toBe("ADMIN");
    await http.patch(path).set(root).send({ isActive: false }).expect(200);
    await http.get("/api/auth/session").set(invited).expect(401);
    await http.post(path + "/invitation").set(root).expect(409);
    const listed = await http.get("/api/admin/admins").query({ q: mail("invited"), status: "SUSPENDED" }).set(root).expect(200);
    expect(listed.body.data).toHaveLength(1);
  });

  it("keeps a super admin when two of them suspend each other", async () => {
    const [a, b] = await Promise.all(["root", "second"].map((name) => prisma.adminUser.findUniqueOrThrow({ where: { email: mail(name) } })));
    const [asA, asB] = [await tokenFor(a!.email), await tokenFor(b!.email)];
    await http.patch(`/api/admin/admins/${a!.id}`).set(asA).send({ role: "SUPPORT" }).expect(409);
    const results = await Promise.all([
      http.patch(`/api/admin/admins/${b!.id}`).set(asA).send({ isActive: false }),
      http.patch(`/api/admin/admins/${a!.id}`).set(asB).send({ isActive: false }),
    ]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(1);
    expect(await prisma.adminUser.count({ where: { id: { in: [a!.id, b!.id] }, isActive: true } })).toBe(1);
  });
});
