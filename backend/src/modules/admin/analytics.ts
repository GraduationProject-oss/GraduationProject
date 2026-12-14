import { prisma } from "../../config/prisma.js";

/**
 * Admin dashboard metrics (BE-12, README "Admin dashboard metrics", acceptance.md §3). The dashboard
 * and the CSV report both read `computeAnalytics`, so their numbers come from one source.
 *
 * Working rules while DEC-15 is open:
 * - The request cohort is every request created in [from, to); status is read at report time.
 * - A user is active in a window when they created a request in it or their last sign-in or token
 *   renewal (`last_active_at`) falls in it. Only the latest activity is stored, so an older period
 *   can undercount. Monthly active users use the 30 days ending at `to`.
 * - A valid response is any offer that was not withdrawn. A reservation is a request with a
 *   selected response. Unavailable means a closed (expired or cancelled) request with no response.
 * - Pharmacy totals use the current account status, because status history is not stored.
 */
export interface Period { from: Date; to: Date }

const TOP = 5;
const DAY = 86_400_000;

type NameCount = { name: string; count: number };

async function medicationCounts(period: Period, condition: "all" | "reserved" | "unavailable"): Promise<NameCount[]> {
  const rows = await prisma.$queryRaw<{ name: string; count: bigint }[]>`
    SELECT COALESCE(corrected_drug_name, drug_name) AS name, COUNT(*) AS count
    FROM drug_requests
    WHERE created_at >= ${period.from} AND created_at < ${period.to}
      AND (${condition}::text <> 'reserved' OR selected_response_id IS NOT NULL)
      AND (${condition}::text <> 'unavailable' OR (first_response_at IS NULL AND status::text IN ('EXPIRED', 'CANCELLED')))
    GROUP BY 1
    ORDER BY count DESC, name ASC
    LIMIT ${TOP}`;
  return rows.map((row) => ({ name: row.name, count: Number(row.count) }));
}

async function activeUsers(from: Date, to: Date) {
  const [row] = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) AS count FROM users u
    WHERE u.created_at < ${to} AND (
      (u.last_active_at >= ${from} AND u.last_active_at < ${to})
      OR EXISTS (SELECT 1 FROM drug_requests r WHERE r.user_id = u.id AND r.created_at >= ${from} AND r.created_at < ${to})
    )`;
  return Number(row.count);
}

const ratio = (part: number, whole: number) => (whole ? Math.round((part / whole) * 10_000) / 10_000 : null);

export async function computeAnalytics(period: Period) {
  const { from, to } = period;
  const cohort = { createdAt: { gte: from, lt: to } };
  const responded = { respondedAt: { gte: from, lt: to } };

  const [
    usersTotal, usersNew, usersActive, usersMonthly,
    pharmaciesTotal, pharmaciesActive, participating, mostActiveRows, ratedRows,
    statuses, succeeded, timing,
    mostRequested, mostReserved, mostUnavailable,
  ] = await Promise.all([
    prisma.user.count({ where: { createdAt: { lt: to } } }),
    prisma.user.count({ where: cohort }),
    activeUsers(from, to),
    activeUsers(new Date(to.getTime() - 30 * DAY), to),
    prisma.pharmacy.count({ where: { createdAt: { lt: to } } }),
    prisma.pharmacy.count({ where: { createdAt: { lt: to }, isActive: true } }),
    prisma.pharmacyResponse.groupBy({ by: ["pharmacyId"], where: responded }).then((rows) => rows.length),
    prisma.pharmacyResponse.groupBy({
      by: ["pharmacyId"], where: responded, _count: { _all: true },
      orderBy: [{ _count: { pharmacyId: "desc" } }, { pharmacyId: "asc" }], take: TOP,
    }),
    prisma.review.groupBy({
      by: ["pharmacyId"], where: cohort, _avg: { rating: true }, _count: { _all: true },
      orderBy: [{ _avg: { rating: "desc" } }, { _count: { pharmacyId: "desc" } }, { pharmacyId: "asc" }], take: TOP,
    }),
    prisma.drugRequest.groupBy({ by: ["status"], where: cohort, _count: { _all: true } }),
    prisma.drugRequest.count({ where: { ...cohort, responses: { some: { status: { not: "WITHDRAWN" } } } } }),
    prisma.$queryRaw<{ seconds: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM (first_response_at - created_at)))::float8 AS seconds
      FROM drug_requests
      WHERE created_at >= ${from} AND created_at < ${to} AND first_response_at IS NOT NULL`,
    medicationCounts(period, "all"),
    medicationCounts(period, "reserved"),
    medicationCounts(period, "unavailable"),
  ]);

  const names = new Map((await prisma.pharmacy.findMany({
    where: { id: { in: [...mostActiveRows, ...ratedRows].map((row) => row.pharmacyId) } },
    select: { id: true, name: true },
  })).map((p) => [p.id, p.name]));

  const byStatus = Object.fromEntries(statuses.map((row) => [row.status, row._count._all]));
  const total = statuses.reduce((sum, row) => sum + row._count._all, 0);
  const completed = byStatus.COMPLETED ?? 0;
  const seconds = timing[0]?.seconds;

  return {
    period: { from: from.toISOString(), to: to.toISOString() },
    users: {
      total: usersTotal, new: usersNew, active: usersActive, monthlyActive: usersMonthly,
      dataAvailable: usersTotal > 0,
    },
    pharmacies: {
      total: pharmaciesTotal, active: pharmaciesActive, participating,
      topRated: ratedRows.map((row) => ({
        pharmacyId: row.pharmacyId, name: names.get(row.pharmacyId) ?? "",
        rating: Math.round((row._avg.rating ?? 0) * 10) / 10, reviewCount: row._count._all,
      })),
      mostActive: mostActiveRows.map((row) => ({
        pharmacyId: row.pharmacyId, name: names.get(row.pharmacyId) ?? "", responseCount: row._count._all,
      })),
      dataAvailable: pharmaciesTotal > 0,
    },
    requests: {
      total, completed, cancelled: byStatus.CANCELLED ?? 0, expired: byStatus.EXPIRED ?? 0,
      dataAvailable: total > 0,
    },
    medications: { mostRequested, mostReserved, mostUnavailable, dataAvailable: total > 0 },
    performance: {
      averageResponseSeconds: seconds == null ? null : Math.round(seconds),
      successRate: ratio(succeeded, total),
      completionRate: ratio(completed, total),
      dataAvailable: total > 0,
    },
  };
}

export type Analytics = Awaited<ReturnType<typeof computeAnalytics>>;

/** Quotes a CSV cell and neutralizes spreadsheet formulas in names entered by users. */
function cell(value: string | number | null) {
  if (value === null) return "";
  const text = typeof value === "number" ? String(value) : /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The period report as CSV (UTF-8 with a BOM so spreadsheet apps read Arabic names). One row per
 * value: section, metric, name (for ranked lists), value, and a note for missing data.
 */
export function analyticsCsv(a: Analytics) {
  const rows: (string | number | null)[][] = [["section", "metric", "name", "value", "note"]];
  const add = (section: string, metric: string, value: number | null, name: string | null = null) =>
    rows.push([section, metric, name, value, value === null ? "No data" : null]);

  rows.push(["period", "from", null, a.period.from, null], ["period", "to", null, a.period.to, null]);
  add("users", "total", a.users.total);
  add("users", "new", a.users.new);
  add("users", "active", a.users.active);
  add("users", "monthly_active", a.users.monthlyActive);
  add("pharmacies", "total", a.pharmacies.total);
  add("pharmacies", "active", a.pharmacies.active);
  add("pharmacies", "participating", a.pharmacies.participating);
  a.pharmacies.topRated.forEach((p) => {
    add("pharmacies", "top_rated_rating", p.rating, p.name);
    add("pharmacies", "top_rated_review_count", p.reviewCount, p.name);
  });
  a.pharmacies.mostActive.forEach((p) => add("pharmacies", "most_active_responses", p.responseCount, p.name));
  add("requests", "total", a.requests.total);
  add("requests", "completed", a.requests.completed);
  add("requests", "cancelled", a.requests.cancelled);
  add("requests", "expired", a.requests.expired);
  a.medications.mostRequested.forEach((m) => add("medications", "most_requested", m.count, m.name));
  a.medications.mostReserved.forEach((m) => add("medications", "most_reserved", m.count, m.name));
  a.medications.mostUnavailable.forEach((m) => add("medications", "most_unavailable", m.count, m.name));
  add("performance", "average_response_seconds", a.performance.averageResponseSeconds);
  add("performance", "success_rate", a.performance.successRate);
  add("performance", "completion_rate", a.performance.completionRate);
  return "﻿" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
