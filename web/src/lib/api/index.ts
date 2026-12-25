"use client";

import mocks from "@/mocks/web-02-mocks.json";
import { config } from "@/lib/config";
import { clearLocalSession, clearMockSession, getMockSession, saveMockSession } from "@/lib/auth/session";
import { apiDownload, apiFetch, ApiClientError, type Download } from "./client";
import type {
  AccountQuery, AdminInvitation, AdminPharmacyRow, AdminRequestQuery, AdminRole, AdminTeamRow, AdminUserRow, Analytics, CredentialsDelivery, DeviceToken,
  DrugRequestDetail, DrugRequestSummary, InboxItem, InboxItemDetail, InboxQuery, NewPharmacy, NotificationPage,
  NotificationQuery, NotificationRecord, Page, PharmacyProfile, PharmacyProfileUpdate, PharmacyResponse, ResponseQuery,
  Review, ReviewPage, ReviewQuery, SessionUser, SystemSettings, AnalyticsQuery,
} from "./types";

type Login = { email?: string; phone?: string; password: string; remember?: boolean };
type Row = AdminPharmacyRow & { credentialsDelivery?: CredentialsDelivery };
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const queryString = (query: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])));
type Feed = import("./schema").paths["/api/pharmacy/notifications"]["get"]["responses"][200]["content"]["application/json"];
export type Notices = Page<Feed["data"][number]> & { unreadCount: number };
const readKey = () => "pf_read_" + mockSession().id;
const live = {
  async register(body: { fullName: string; email?: string; phone?: string; password: string }) {
    clearLocalSession();
    return apiFetch<SessionUser>("/api/auth/register", json("POST", body));
  },
  notices: (unread: boolean, cursor?: string) => apiFetch<Notices>("/api/pharmacy/notifications" + queryString({ unread: String(unread), cursor })),
  readAll: () => apiFetch<void>("/api/pharmacy/notifications/read", json("PUT")),
  async login(body: Login) {
    clearLocalSession();
    return apiFetch<SessionUser>("/api/auth/login", json("POST", body));
  },
  session: () => apiFetch<SessionUser>("/api/auth/session"),
  async logout() {
    const revoke = () => apiFetch<void>("/api/auth/logout", json("POST"));
    if (navigator.locks) await navigator.locks.request("pf-session-refresh", revoke);
    else await revoke();
  },
  changePassword: (password: string, currentPassword?: string) => apiFetch<SessionUser>("/api/auth/password", json("PUT", { password, currentPassword })),
  requestRecovery: (email: string) => apiFetch<void>("/api/auth/recovery", json("POST", { email })),
  confirmRecovery: (body: { email: string; token: string; password: string }) => apiFetch<void>("/api/auth/recovery/confirm", json("POST", body)),
  admins: (query: AccountQuery) => apiFetch<Page<AdminTeamRow>>("/api/admin/admins" + queryString(query)),
  createAdmin: (body: { fullName: string; email: string; role: AdminRole }) =>
    apiFetch<AdminTeamRow & { invitation: AdminInvitation }>("/api/admin/admins", json("POST", body)),
  updateAdmin: (id: string, body: { role?: AdminRole; isActive?: boolean }) => apiFetch<AdminTeamRow>("/api/admin/admins/" + id, json("PATCH", body)),
  inviteAdmin: (id: string) => apiFetch<AdminInvitation>("/api/admin/admins/" + id + "/invitation", json("POST")),
  pharmacies: (query: AccountQuery) => apiFetch<Page<AdminPharmacyRow>>("/api/admin/pharmacies" + queryString(query)),
  createPharmacy: (body: NewPharmacy) => apiFetch<Row>("/api/admin/pharmacies", json("POST", body)),
  resendCredentials: (id: string) => apiFetch<CredentialsDelivery>("/api/admin/pharmacies/" + id + "/credentials", json("POST")),
  pharmacyStatus: (id: string, isActive: boolean) => apiFetch<AdminPharmacyRow>("/api/admin/pharmacies/" + id + "/status", json("PATCH", { isActive })),
  users: (query: AccountQuery) => apiFetch<Page<AdminUserRow>>("/api/admin/users" + queryString(query)),
  userStatus: (id: string, isActive: boolean) => apiFetch<AdminUserRow>("/api/admin/users/" + id + "/status", json("PATCH", { isActive })),
  pharmacyProfile: () => apiFetch<PharmacyProfile>("/api/pharmacy/profile"),
  updatePharmacyProfile: (body: PharmacyProfileUpdate) => apiFetch<PharmacyProfile>("/api/pharmacy/profile", json("PUT", body)),
  pharmacyInbox: (query: InboxQuery = {}) => apiFetch<Page<InboxItem>>("/api/pharmacy/inbox" + queryString(query)),
  inboxItem: (requestId: string) => apiFetch<InboxItemDetail>("/api/pharmacy/inbox/" + requestId),
  // WEB-07: one key per form submission, so a double click or a retried request records one offer.
  respond: (requestId: string, reservationMinutes: number, idempotencyKey: string) => apiFetch<PharmacyResponse>("/api/responses",
    { ...json("POST", { requestId, reservationMinutes }), headers: { "Idempotency-Key": idempotencyKey } }),
  withdrawResponse: (responseId: string) => apiFetch<void>("/api/responses/" + responseId, json("DELETE")),
  myResponses: (query: ResponseQuery = {}) => apiFetch<Page<PharmacyResponse>>("/api/responses" + queryString(query)),
  adminRequests: (query: AdminRequestQuery = {}) => apiFetch<Page<DrugRequestSummary>>("/api/admin/requests" + queryString(query)),
  adminRequest: (requestId: string) => apiFetch<DrugRequestDetail>("/api/admin/requests/" + requestId),
  registerDevice: (token: string) => apiFetch<DeviceToken>("/api/devices/tokens",
    json("POST", { token, platform: "WEB", userAgent: navigator.userAgent.slice(0, 255) })),
  removeDevice: (token: string) => apiFetch<void>("/api/devices/tokens/" + encodeURIComponent(token), json("DELETE")),
  adminAnalytics: (period: AnalyticsQuery) => apiFetch<Analytics>("/api/admin/analytics" + queryString(period)),
  // WEB-10: the CSV comes from the same server calculation as the dashboard.
  downloadReport: (period: AnalyticsQuery): Promise<Download> => apiDownload("/api/admin/reports" + queryString({ ...period, format: "csv" }),
    "pharma-finder-report.csv"),
  adminReviews: (query: ReviewQuery = {}) => apiFetch<ReviewPage>("/api/admin/reviews" + queryString(query)),
  adminNotifications: (query: NotificationQuery = {}) => apiFetch<NotificationPage>("/api/admin/notifications" + queryString(query)),
  adminSettings: () => apiFetch<SystemSettings>("/api/admin/settings"),
  updateSettings: (body: SystemSettings) => apiFetch<SystemSettings>("/api/admin/settings", json("PUT", body)),
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 180));
const emptyPage = { nextCursor: null, hasMore: false };
const seedPharmacies: Row[] = mocks.pharmacies.map((p, i) => ({
  ...p, email: i === 0 ? "pharmacy@example.com" : "pharmacy" + i + "@example.com",
  isActive: true, profileSetupRequired: false, credentialsDeliveryStatus: "SENT",
  createdAt: "2026-01-02T00:00:00Z",
}));
const seedUsers: AdminUserRow[] = [
  { id: "patient-one", fullName: "محمد عادل", email: "mohamed@example.com", phone: "+201000001001", isActive: true, requestCount: 4, createdAt: "2026-01-02T00:00:00Z" },
  { id: "patient-two", fullName: "سارة أحمد", email: "sara@example.com", phone: "+201000001002", isActive: true, requestCount: 2, createdAt: "2026-01-03T00:00:00Z" },
];

function readMock<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) as T : fallback;
}

const pharmacyKey = "pf_mock_pharmacies";
const usersKey = "pf_mock_patients";
const readPharmacies = () => readMock(pharmacyKey, seedPharmacies);
const readUsers = () => readMock(usersKey, seedUsers);
const writePharmacies = (rows: Row[]) => localStorage.setItem(pharmacyKey, JSON.stringify(rows));
const mockSession = () => {
  const user = getMockSession();
  if (!user) throw new ApiClientError(401, "UNAUTHORIZED", "انتهت الجلسة.");
  return user;
};

// Mock offers live in localStorage so a response survives a reload; the fixture's own offer is the starting point.
const responsesKey = "pf_mock_responses";
const readMockResponses = () => readMock<Record<string, PharmacyResponse>>(responsesKey, {});
const writeMockResponses = (rows: Record<string, PharmacyResponse>) => localStorage.setItem(responsesKey, JSON.stringify(rows));
const clockStatus = (r: PharmacyResponse): PharmacyResponse["status"] =>
  r.status === "ACTIVE" && new Date(r.expiresAt) <= new Date() ? "EXPIRED" : r.status;

function mockInbox(): InboxItem[] {
  const stored = readMockResponses();
  return (mocks.pharmacyInbox as Page<InboxItem>).data.map((item) => {
    const mine = stored[item.requestId!] ?? item.myResponse;
    if (!mine) return item;
    const open = item.status === "PENDING" || item.status === "RESPONDED";
    return { ...item, status: open && mine.status !== "WITHDRAWN" ? "RESPONDED" : item.status, myResponse: { ...mine, status: clockStatus(mine) } };
  });
}

const withRequest = (response: PharmacyResponse, item: InboxItem): PharmacyResponse => ({
  ...response,
  request: { id: item.requestId, drugName: item.drugName, status: item.status, hasImage: item.hasImage,
    selectedThisResponse: response.isSelected ?? false, completedAt: null, cancelledAt: null, expiredAt: null },
});

// WEB-09 mock rows: a few reviews and deliveries tied to the fixture pharmacies and requests.
const [nour, shifa] = mocks.pharmacies;
const [firstRequest, secondRequest] = (mocks.requestList as Page<DrugRequestSummary>).data;
const mockReviews: Review[] = [
  [nour, 5, "تعامل ممتاز والدواء كان جاهز أول ما وصلت.", "Augmentin 1g", "محمد عادل"],
  [shifa, 2, "وصلت قبل ميعاد انتهاء الحجز وقالوا الدواء خلص.", "Concor 5mg", "سارة أحمد"],
  [nour, 4, null, "Concor 5mg", "محمد عادل"],
].map(([pharmacy, rating, comment, drugName, patientName], i) => ({
  id: "review-" + i, requestId: (i % 2 ? secondRequest : firstRequest).id, userId: "patient-" + i,
  pharmacyId: (pharmacy as typeof nour).id, pharmacyName: (pharmacy as typeof nour).name,
  rating: rating as number, comment: comment as string | null, drugName: drugName as string, patientName: patientName as string,
  createdAt: new Date(Date.UTC(2026, 11, 12 - i, 9)).toISOString(),
}));
const mockNotifications: NotificationRecord[] = [
  ["PHARMACY", nour, "EMAIL", "SENT", 1], ["PHARMACY", nour, "PUSH", "SENT", 1],
  ["PHARMACY", shifa, "PUSH", "FAILED", 3], ["PHARMACY", shifa, "EMAIL", "PENDING", 1],
].map(([recipientType, pharmacy, channel, status, attempts], i) => ({
  id: "notification-" + i, recipientType: recipientType as "PHARMACY", recipientId: (pharmacy as typeof nour).id,
  recipientName: (pharmacy as typeof nour).name, requestId: firstRequest.id ?? null,
  channel: channel as NotificationRecord["channel"], status: status as NotificationRecord["status"],
  title: "طلب دواء جديد", body: "وصلك طلب جديد في فارما فايندر.", isRead: false, attempts: attempts as number,
  sentAt: status === "SENT" ? new Date(Date.UTC(2026, 11, 14, 7, i)).toISOString() : null,
  createdAt: new Date(Date.UTC(2026, 11, 14, 7, i)).toISOString(),
}));
const settingsKey = "pf_mock_settings";
const seedSettings: SystemSettings = {
  serviceAreaCity: "Sohag", serviceAreaCenter: { latitude: 26.5591, longitude: 31.6957 },
  distributionRadiusMeters: 5000, requestTimeoutMinutes: 1440, defaultTimezone: "Africa/Cairo",
};

function filtered<T extends { isActive?: boolean }>(rows: T[], query: AccountQuery, searchText: (row: T) => string): Page<T> {
  return { pageInfo: emptyPage, data: rows.filter((row) =>
    (!query.status || row.isActive === (query.status === "ACTIVE")) &&
    (!query.q || searchText(row).toLowerCase().includes(query.q.toLowerCase()))) };
}

const adminsKey = "pf_mock_admins";
const seedAdmins: AdminTeamRow[] = [
  { id: "mock-admin", fullName: "مدير النظام", email: "admin@example.com", role: "SUPER_ADMIN", isActive: true, createdAt: "2026-01-01T00:00:00Z" },
  { id: "mock-support", fullName: "الدعم الفني", email: "support@example.com", role: "SUPPORT", isActive: true, createdAt: "2026-01-01T00:00:00Z" },
];
const readAdmins = () => readMock(adminsKey, seedAdmins);

const mock: typeof live = {
  async register({ fullName, email, phone }) {
    await pause();
    const rows = readUsers();
    if ([...rows, ...readPharmacies(), ...readAdmins()].some(row =>
      (email && row.email === email) || (phone && "phone" in row && row.phone === phone))) {
      throw new ApiClientError(409, "DUPLICATE_IDENTIFIER", "الحساب موجود بالفعل.");
    }
    const patient = { id: crypto.randomUUID(), fullName, email, phone };
    localStorage.setItem(usersKey, JSON.stringify([...rows, {
      ...patient, isActive: true, requestCount: 0, createdAt: new Date().toISOString(),
    }]));
    const user: SessionUser = { ...patient, role: "PATIENT" };
    saveMockSession(user);
    return user;
  },
  async requestRecovery() { await pause(); },
  async confirmRecovery() { await pause(); },
  async admins(query) {
    await pause();
    return filtered(readAdmins(), query, (row) => row.fullName + " " + row.email);
  },
  async createAdmin(body) {
    await pause();
    const rows = readAdmins();
    if (rows.some((row) => row.email === body.email)) throw new ApiClientError(409, "DUPLICATE_IDENTIFIER", "البريد مسجّل بالفعل.");
    const row: AdminTeamRow = { ...body, id: crypto.randomUUID(), isActive: true, createdAt: new Date().toISOString() };
    localStorage.setItem(adminsKey, JSON.stringify([row, ...rows]));
    return { ...row, invitation: { status: "SENT" } };
  },
  async updateAdmin(id, body) {
    await pause();
    const rows = readAdmins().map((row) => row.id === id ? { ...row, ...body } : row);
    localStorage.setItem(adminsKey, JSON.stringify(rows));
    return rows.find((row) => row.id === id)!;
  },
  async inviteAdmin() { await pause(); return { status: "SENT" }; },
  async login({ email, phone, password }) {
    await pause();
    if (!password) throw new ApiClientError(422, "VALIDATION_ERROR", "أدخل كلمة المرور.");
    const patient = readUsers().find(row => (email && row.email === email.toLowerCase()) || (phone && row.phone === phone));
    if (patient?.id) {
      if (!patient.isActive) throw new ApiClientError(403, "ACCOUNT_SUSPENDED", "الحساب موقوف.");
      const user: SessionUser = { id: patient.id, fullName: patient.fullName, email, phone, role: "PATIENT" };
      saveMockSession(user);
      return user;
    }
    const isAdmin = email?.toLowerCase().startsWith("admin") || email?.toLowerCase().startsWith("support");
    const pharmacy = readPharmacies().find((p) => p.email === email || p.phone === phone) ?? seedPharmacies[0];
    if (!isAdmin && !pharmacy.isActive) throw new ApiClientError(403, "ACCOUNT_SUSPENDED", "الحساب موقوف.");
    const user: SessionUser = isAdmin
      ? { id: "mock-admin", role: "ADMIN", fullName: "مدير النظام", email, adminRole: email?.startsWith("support") ? "SUPPORT" : "SUPER_ADMIN" }
      : { id: pharmacy.id!, role: "PHARMACY", fullName: pharmacy.name, email: pharmacy.email, pharmacyId: pharmacy.id,
          mustChangePassword: pharmacy.mustChangePassword, profileSetupRequired: pharmacy.profileSetupRequired };
    saveMockSession(user);
    return user;
  },
  async session() { return mockSession(); },
  async logout() { clearMockSession(); },
  async changePassword() {
    const user = { ...mockSession(), mustChangePassword: false };
    writePharmacies(readPharmacies().map((p) => p.id === user.id ? { ...p, mustChangePassword: false } : p));
    saveMockSession(user);
    return user;
  },
  async pharmacies(query) {
    await pause();
    return filtered(readPharmacies(), query, (p) => [p.name, p.address, p.email, p.phone].join(" "));
  },
  async createPharmacy(body) {
    await pause();
    const rows = readPharmacies();
    const duplicate = rows.find((p) => p.email === body.email || p.phone === body.phone);
    if (duplicate) throw new ApiClientError(409, "DUPLICATE_IDENTIFIER", "البيانات مكررة.", undefined,
      [{ field: duplicate.email === body.email ? "email" : "phone" }]);
    const row: Row = {
      ...body, id: crypto.randomUUID(), isActive: true, profileSetupRequired: true, mustChangePassword: true,
      credentialsDeliveryStatus: "SENT", credentialsDelivery: { channel: "EMAIL", status: "SENT", attemptedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(), reviewCount: 0, rating: 0,
    };
    writePharmacies([row, ...rows]);
    return row;
  },
  async resendCredentials() { return { channel: "EMAIL", status: "SENT", attemptedAt: new Date().toISOString() }; },
  async pharmacyStatus(id, isActive) {
    const rows = readPharmacies().map((p) => p.id === id ? { ...p, isActive } : p);
    writePharmacies(rows);
    return rows.find((p) => p.id === id)!;
  },
  async users(query) {
    await pause();
    return filtered(readUsers(), query, (u) => [u.fullName, u.email, u.phone].join(" "));
  },
  async userStatus(id, isActive) {
    const rows = readUsers().map((u) => u.id === id ? { ...u, isActive } : u);
    localStorage.setItem(usersKey, JSON.stringify(rows));
    return rows.find((u) => u.id === id)!;
  },
  async pharmacyProfile() {
    const user = mockSession();
    const row = readPharmacies().find((p) => p.id === user.id) ?? seedPharmacies[0];
    return readMock<PharmacyProfile>("pf_mock_profile_" + user.id, {
      ...row, schedule: row.profileSetupRequired ? [] : Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek, openingTime: "09:00", closingTime: "23:00", isClosed: dayOfWeek === 5, closesNextDay: false,
      })),
    });
  },
  async updatePharmacyProfile(body) {
    const profile = { ...await mock.pharmacyProfile(), ...body };
    profile.profileSetupRequired = !profile.address || profile.latitude == null || profile.longitude == null || profile.schedule?.length !== 7;
    const user = { ...mockSession(), profileSetupRequired: profile.profileSetupRequired };
    localStorage.setItem("pf_mock_profile_" + user.id, JSON.stringify(profile));
    writePharmacies(readPharmacies().map((p) => p.id === user.id ? { ...p, ...profile } : p));
    saveMockSession(user);
    return profile;
  },
  async notices(unread) {
    const read = readMock<string[]>(readKey(), []);
    const rows = mockInbox().flatMap(({ requestId, createdAt }) => requestId && createdAt ? [{ id: requestId, requestId, createdAt, isRead: read.includes(requestId) }] : []);
    const fresh = rows.filter(r => !r.isRead);
    return { data: unread ? fresh : rows, unreadCount: fresh.length, pageInfo: { nextCursor: null, hasMore: false } };
  },
  async readAll() { localStorage.setItem(readKey(), JSON.stringify(mockInbox().map(r => r.requestId))); },
  async pharmacyInbox(query = {}) {
    await pause();
    const page = mocks.pharmacyInbox as Page<InboxItem>;
    return { ...page, data: mockInbox().filter((item) => (!query.status || item.status === query.status) &&
      (!query.responded || Boolean(item.myResponse) === (query.responded === "true"))) };
  },
  async respond(requestId, reservationMinutes) {
    await pause();
    const item = mockInbox().find((row) => row.requestId === requestId);
    if (!item) throw new ApiClientError(403, "NOT_ELIGIBLE", "الطلب ده ما اتوزّعش على صيدليتك.");
    if (item.myResponse) {
      if (item.myResponse.reservationMinutes === reservationMinutes && item.myResponse.status !== "WITHDRAWN") return withRequest(item.myResponse, item);
      throw new ApiClientError(409, "DUPLICATE_RESPONSE", "ردّيت على الطلب ده قبل كده.");
    }
    if (item.status !== "PENDING" && item.status !== "RESPONDED") throw new ApiClientError(409, "REQUEST_CLOSED", "الطلب اتقفل.");
    const now = new Date();
    const response: PharmacyResponse = {
      id: crypto.randomUUID(), requestId, pharmacyId: mockSession().id, reservationMinutes: reservationMinutes as PharmacyResponse["reservationMinutes"],
      respondedAt: now.toISOString(), expiresAt: new Date(now.getTime() + reservationMinutes * 60_000).toISOString(),
      status: "ACTIVE", isSelected: false, withdrawnAt: null,
    };
    writeMockResponses({ ...readMockResponses(), [requestId]: response });
    return withRequest(response, { ...item, status: "RESPONDED" });
  },
  async withdrawResponse(responseId) {
    const stored = readMockResponses();
    const entry = Object.values(stored).find((r) => r.id === responseId);
    if (!entry || entry.status !== "ACTIVE" || new Date(entry.expiresAt) <= new Date()) {
      throw new ApiClientError(409, "INVALID_STATE", "العرض ده مينفعش يتسحب.");
    }
    writeMockResponses({ ...stored, [entry.requestId]: { ...entry, status: "WITHDRAWN", withdrawnAt: new Date().toISOString() } });
  },
  async myResponses(query = {}) {
    await pause();
    const now = new Date();
    const rows = mockInbox().filter((item) => item.myResponse).map((item) => withRequest(item.myResponse!, item))
      .filter((r) => !query.status || r.status === query.status)
      .filter((r) => query.open === undefined || (r.status === "ACTIVE" && new Date(r.expiresAt) > now) === (query.open === "true"));
    return { pageInfo: emptyPage, data: rows };
  },
  async inboxItem(requestId) {
    await pause();
    const item = mockInbox().find((row) => row.requestId === requestId);
    if (!item) throw new ApiClientError(404, "NOT_FOUND", "الطلب غير موجود.");
    localStorage.setItem(readKey(), JSON.stringify([...new Set([...readMock<string[]>(readKey(), []), requestId])]));
    const request = mocks.requestWithTwoResponses.id === requestId ? mocks.requestWithTwoResponses : null;
    return {
      ...item, imageUrl: null, originalDrugName: request?.originalDrugName ?? null, allowedDurations: [30, 60, 120, 240, 1440],
      ...(item.myResponse ? { otherResponseCount: Math.max(0, (request?.responses.length ?? 1) - 1) } : {}),
    };
  },
  async adminRequests(query = {}) {
    await pause();
    const page = mocks.requestList as Page<DrugRequestSummary>;
    const q = query.q?.toLowerCase();
    return { ...page, data: page.data.filter((row) => (!query.status || row.status === query.status) &&
      (!q || row.id === q || Boolean(row.drugName?.toLowerCase().includes(q)))) };
  },
  async adminRequest(requestId) {
    await pause();
    if (mocks.requestWithTwoResponses.id === requestId) return mocks.requestWithTwoResponses as DrugRequestDetail;
    const row = (mocks.requestList as Page<DrugRequestSummary>).data.find((item) => item.id === requestId);
    if (!row) throw new ApiClientError(404, "NOT_FOUND", "الطلب غير موجود.");
    return { id: row.id!, drugName: row.drugName!, status: row.status!, createdAt: row.createdAt!, originalDrugName: null,
      location: mocks.requestWithTwoResponses.location, imageUrl: null, responses: [], review: null };
  },
  async registerDevice(token) {
    return { id: token, ownerType: "PHARMACY", ownerId: mockSession().id, platform: "WEB", createdAt: new Date().toISOString() };
  },
  async removeDevice() {},
  async adminAnalytics(period) {
    await pause();
    // Periods before the mock data start show the contract's empty-period example.
    const sample = (period.to <= "2026-01-01" ? mocks.adminMetricsEmptyPeriod : mocks.adminMetricsSample) as Analytics;
    return { ...sample, period };
  },
  async downloadReport(period) {
    const a = await mock.adminAnalytics(period);
    const rows = [["section", "metric", "value"], ["period", "from", period.from], ["period", "to", period.to],
      ...Object.entries(a.requests).filter(([k]) => k !== "dataAvailable").map(([k, v]) => ["requests", k, String(v)]),
      ...Object.entries(a.performance).filter(([k]) => k !== "dataAvailable").map(([k, v]) => ["performance", k, v === null ? "" : String(v)])];
    return { blob: new Blob(["﻿" + rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }), filename: "pharma-finder-report-mock.csv" };
  },
  async adminReviews(query = {}) {
    await pause();
    const scope = mockReviews.filter((r) => !query.pharmacyId || r.pharmacyId === query.pharmacyId);
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as ReviewPage["summary"]["distribution"];
    scope.forEach((r) => { distribution[String(r.rating) as "1"]++; });
    return {
      pageInfo: emptyPage,
      data: scope.filter((r) => (!query.maxRating || r.rating! <= Number(query.maxRating)) &&
        (!query.hasComment || Boolean(r.comment) === (query.hasComment === "true"))),
      summary: {
        reviewCount: scope.length, commentCount: scope.filter((r) => r.comment).length, distribution,
        averageRating: scope.length ? Math.round(scope.reduce((s, r) => s + r.rating!, 0) / scope.length * 10) / 10 : null,
      },
    };
  },
  async adminNotifications(query = {}) {
    await pause();
    const scope = mockNotifications.filter((n) => (!query.channel || n.channel === query.channel) &&
      (!query.recipientType || n.recipientType === query.recipientType) && (!query.requestId || n.requestId === query.requestId));
    const summary = { PENDING: 0, SENT: 0, FAILED: 0 };
    scope.forEach((n) => { summary[n.status!]++; });
    return { pageInfo: emptyPage, data: scope.filter((n) => !query.status || n.status === query.status), summary };
  },
  async adminSettings() { await pause(); return readMock(settingsKey, seedSettings); },
  async updateSettings(body) {
    await pause();
    if (mockSession().adminRole === "SUPPORT") throw new ApiClientError(403, "FORBIDDEN", "الإجراء ده مش متاح لدورك.");
    localStorage.setItem(settingsKey, JSON.stringify(body));
    return body;
  },
};

export const api = config.dataSource === "mock" ? mock : live;
export { ApiClientError, errorText } from "./client";
