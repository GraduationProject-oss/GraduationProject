/**
 * Development seed (BE-02). Sohag sample data that links a patient, requests, two responses,
 * a selected pharmacy, and a review. IDs for the pharmacies and the RESPONDED request match
 * delivery-plan/fixtures/web-02-mocks.json so mock and live data point at the same records.
 *
 * All names, phones, and coordinates are invented. Passwords are development-only.
 * Re-running is safe: every record is upserted by a fixed id or unique key.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { distanceMeters } from "../src/modules/distribution/geo.js";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL! }) });

const DEV_PASSWORD = "Dev-Pass-123";

const IDS = {
  patient: "99999999-9999-4999-8999-999999999991",
  pharmacyNour: "11111111-1111-4111-8111-111111111111",
  pharmacyShifa: "22222222-2222-4222-8222-222222222222",
  pharmacyOutOfRange: "33333333-3333-4333-8333-333333333333",
  requestResponded: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  requestPending: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab",
  requestCompleted: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac",
  responseNour: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  responseShifa: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  responseCompletedNour: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
  responseCompletedShifa: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4",
  review: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
};

const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const at = (iso: string) => new Date(iso);

async function main() {
  if (process.env.NODE_ENV === "production") throw Error("Development fixtures cannot run in production.");
  const hash = await bcrypt.hash(DEV_PASSWORD, 10);

  // Service area and policy values are settings, not code (erd.md, README product decisions).
  const settings: Record<string, string> = {
    "service_area.governorate": "Sohag",
    "service_area.center_lat": "26.5591",
    "service_area.center_lng": "31.6957",
    "service_area.radius_km": "25",
    "distribution.radius_km": "5",
    "distribution.include_closed_pharmacies": "false",
    "request.pending_timeout_minutes": "1440", // DEC-07, proposed
    "response.allowed_minutes": "30,60,120,240,1440",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }

  await prisma.adminUser.upsert({
    where: { email: "admin@pharma-finder.local" },
    update: {},
    create: { fullName: "مدير النظام", email: "admin@pharma-finder.local", passwordHash: hash, role: "SUPER_ADMIN" },
  });
  await prisma.adminUser.upsert({
    where: { email: "support@pharma-finder.local" },
    update: {},
    create: { fullName: "الدعم الفني", email: "support@pharma-finder.local", passwordHash: hash, role: "SUPPORT" },
  });

  await prisma.user.upsert({
    where: { id: IDS.patient },
    update: {},
    create: {
      id: IDS.patient,
      fullName: "مريض تجريبي",
      email: "patient@pharma-finder.local",
      phone: "+201000000001",
      passwordHash: hash,
      latitude: 26.5569,
      longitude: 31.6948,
    },
  });

  const pharmacies = [
    {
      id: IDS.pharmacyNour,
      name: "صيدلية النور",
      email: "nour@pharma-finder.local",
      phone: "+201000000101",
      whatsapp: "+201000000101",
      address: "شارع الجمهورية، سوهاج",
      latitude: 26.5591,
      longitude: 31.6941,
      hours: ["09:00", "23:00"],
    },
    {
      id: IDS.pharmacyShifa,
      name: "صيدلية الشفاء",
      email: "shifa@pharma-finder.local",
      phone: "+201000000102",
      whatsapp: "+201000000102",
      address: "شارع 15، سوهاج",
      latitude: 26.5624,
      longitude: 31.6988,
      hours: ["10:00", "22:00"],
    },
    {
      // Outside the distribution radius: the cross-team test expects it to receive nothing.
      id: IDS.pharmacyOutOfRange,
      name: "صيدلية الأمل (طهطا)",
      email: "amal@pharma-finder.local",
      phone: "+201000000103",
      whatsapp: null,
      address: "طهطا، سوهاج",
      latitude: 26.7693,
      longitude: 31.5021,
      hours: ["09:00", "21:00"],
    },
  ];

  for (const { hours, ...p } of pharmacies) {
    await prisma.pharmacy.upsert({
      where: { id: p.id },
      update: {},
      create: { ...p, passwordHash: hash, credentialsSentAt: new Date(), profileCompletedAt: new Date() },
    });
    for (let day = 0; day <= 6; day++) {
      const isClosed = day === 5; // Friday closed, to exercise closed days (BE-04)
      const data = {
        isClosed,
        closesNextDay: false,
        openingTime: isClosed ? null : time(hours[0]),
        closingTime: isClosed ? null : time(hours[1]),
      };
      await prisma.pharmacySchedule.upsert({
        where: { pharmacyId_dayOfWeek: { pharmacyId: p.id, dayOfWeek: day } },
        update: data,
        create: { pharmacyId: p.id, dayOfWeek: day, ...data },
      });
    }
  }

  const dictionary = ["Augmentin 1g", "Concor 5mg", "Panadol Extra", "Brufen 400mg", "Nexium 40mg"];
  for (const drugName of dictionary) {
    const normalizedName = drugName.toLowerCase();
    const exists = await prisma.drugDictionary.findFirst({ where: { normalizedName } });
    if (!exists) await prisma.drugDictionary.create({ data: { drugName, normalizedName, source: "dev-seed v1" } });
  }

  // 1) RESPONDED with two independent offers (30 min and 2 h) — matches web-02-mocks.json.
  await prisma.drugRequest.upsert({
    where: { id: IDS.requestResponded },
    update: {},
    create: {
      id: IDS.requestResponded,
      userId: IDS.patient,
      drugName: "Augmentin",
      correctedDrugName: "Augmentin 1g",
      status: "RESPONDED",
      requestLatitude: 26.5569,
      requestLongitude: 31.6948,
      createdAt: at("2026-01-14T09:12:00Z"),
      firstResponseAt: at("2026-01-14T09:18:00Z"),
    },
  });
  await upsertResponse(IDS.responseNour, IDS.requestResponded, IDS.pharmacyNour, 30, "2026-01-14T09:18:00Z");
  await upsertResponse(IDS.responseShifa, IDS.requestResponded, IDS.pharmacyShifa, 120, "2026-01-14T09:24:00Z");

  // 2) PENDING with no responses.
  await prisma.drugRequest.upsert({
    where: { id: IDS.requestPending },
    update: {},
    create: {
      id: IDS.requestPending,
      userId: IDS.patient,
      drugName: "Concor 5mg",
      status: "PENDING",
      requestLatitude: 26.5569,
      requestLongitude: 31.6948,
      createdAt: at("2026-01-14T10:05:00Z"),
    },
  });

  // 3) COMPLETED: selected pharmacy, completion timestamp, and a review.
  await prisma.drugRequest.upsert({
    where: { id: IDS.requestCompleted },
    update: {},
    create: {
      id: IDS.requestCompleted,
      userId: IDS.patient,
      drugName: "Panadol Extra",
      correctedDrugName: "Panadol Extra",
      status: "COMPLETED",
      requestLatitude: 26.5569,
      requestLongitude: 31.6948,
      createdAt: at("2026-01-10T18:00:00Z"),
      firstResponseAt: at("2026-01-10T18:04:00Z"),
      completedAt: at("2026-01-10T18:40:00Z"),
    },
  });
  await upsertResponse(IDS.responseCompletedNour, IDS.requestCompleted, IDS.pharmacyNour, 60, "2026-01-10T18:04:00Z", "SELECTED");
  await upsertResponse(IDS.responseCompletedShifa, IDS.requestCompleted, IDS.pharmacyShifa, 30, "2026-01-10T18:09:00Z", "EXPIRED");
  await prisma.drugRequest.update({
    where: { id: IDS.requestCompleted },
    data: { selectedPharmacyId: IDS.pharmacyNour, selectedResponseId: IDS.responseCompletedNour },
  });
  await prisma.review.upsert({
    where: { requestId: IDS.requestCompleted },
    update: {},
    create: {
      id: IDS.review,
      userId: IDS.patient,
      pharmacyId: IDS.pharmacyNour,
      requestId: IDS.requestCompleted,
      rating: 5,
      comment: "تعامل ممتاز والدواء كان جاهز",
    },
  });
  await prisma.pharmacy.update({ where: { id: IDS.pharmacyNour }, data: { rating: 5 } });

  // BE-07 recipient lists: both in-range pharmacies received every sample request; the Tahta pharmacy did not.
  const requestPoint = { latitude: 26.5569, longitude: 31.6948 };
  const inRange = pharmacies.filter((p) => p.id !== IDS.pharmacyOutOfRange);
  for (const requestId of [IDS.requestResponded, IDS.requestPending, IDS.requestCompleted]) {
    await prisma.requestRecipient.createMany({
      data: inRange.map((p) => ({
        requestId, pharmacyId: p.id, distanceMeters: distanceMeters(requestPoint, { latitude: p.latitude, longitude: p.longitude }),
      })),
      skipDuplicates: true,
    });
  }

  console.log(`Seed complete. Dev password for every seeded account: ${DEV_PASSWORD}`);
}

async function upsertResponse(
  id: string,
  requestId: string,
  pharmacyId: string,
  minutes: number,
  respondedAtIso: string,
  status: "ACTIVE" | "EXPIRED" | "SELECTED" = "ACTIVE",
) {
  const respondedAt = at(respondedAtIso);
  await prisma.pharmacyResponse.upsert({
    where: { id },
    update: {},
    create: {
      id,
      requestId,
      pharmacyId,
      reservationMinutes: minutes,
      respondedAt,
      expiresAt: new Date(respondedAt.getTime() + minutes * 60_000),
      status,
      isSelected: status === "SELECTED",
    },
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
