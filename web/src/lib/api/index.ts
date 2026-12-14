"use client";

import mocks from "@/mocks/web-02-mocks.json";
import { config } from "@/lib/config";
import { clearLocalSession, clearMockSession, getMockSession, saveMockSession } from "@/lib/auth/session";
import { apiFetch, ApiClientError } from "./client";
import type {
  AccountQuery, AdminPharmacyRow, AdminUserRow, Analytics, CredentialsDelivery, DrugRequestSummary,
  InboxItem, NewPharmacy, Page, PharmacyProfile, PharmacyProfileUpdate, SessionUser,
} from "./types";

type Login = { email?: string; phone?: string; password: string; remember?: boolean };
type Row = AdminPharmacyRow & { credentialsDelivery?: CredentialsDelivery };
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const queryString = (query: AccountQuery) => "?" + new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])));
const live = {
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
  changePassword: (password: string) => apiFetch<SessionUser>("/api/auth/password", json("PUT", { password })),
  pharmacies: (query: AccountQuery) => apiFetch<Page<AdminPharmacyRow>>("/api/admin/pharmacies" + queryString(query)),
  createPharmacy: (body: NewPharmacy) => apiFetch<Row>("/api/admin/pharmacies", json("POST", body)),
  resendCredentials: (id: string) => apiFetch<CredentialsDelivery>("/api/admin/pharmacies/" + id + "/credentials", json("POST")),
  pharmacyStatus: (id: string, isActive: boolean) => apiFetch<AdminPharmacyRow>("/api/admin/pharmacies/" + id + "/status", json("PATCH", { isActive })),
  users: (query: AccountQuery) => apiFetch<Page<AdminUserRow>>("/api/admin/users" + queryString(query)),
  userStatus: (id: string, isActive: boolean) => apiFetch<AdminUserRow>("/api/admin/users/" + id + "/status", json("PATCH", { isActive })),
  pharmacyProfile: () => apiFetch<PharmacyProfile>("/api/pharmacy/profile"),
  updatePharmacyProfile: (body: PharmacyProfileUpdate) => apiFetch<PharmacyProfile>("/api/pharmacy/profile", json("PUT", body)),
  pharmacyInbox: () => apiFetch<Page<InboxItem>>("/api/pharmacy/inbox"),
  adminRequests: () => apiFetch<Page<DrugRequestSummary>>("/api/admin/requests"),
  adminAnalytics: () => apiFetch<Analytics>("/api/admin/analytics"),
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

function filtered<T extends { isActive?: boolean }>(rows: T[], query: AccountQuery, searchText: (row: T) => string): Page<T> {
  return { pageInfo: emptyPage, data: rows.filter((row) =>
    (!query.status || row.isActive === (query.status === "ACTIVE")) &&
    (!query.q || searchText(row).toLowerCase().includes(query.q.toLowerCase()))) };
}

const mock: typeof live = {
  async login({ email, phone, password }) {
    await pause();
    if (!password) throw new ApiClientError(422, "VALIDATION_ERROR", "أدخل كلمة المرور.");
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
  async pharmacyInbox() { await pause(); return mocks.pharmacyInbox as Page<InboxItem>; },
  async adminRequests() { await pause(); return mocks.requestList as Page<DrugRequestSummary>; },
  async adminAnalytics() { await pause(); return mocks.adminMetricsSample as Analytics; },
};

export const api = config.dataSource === "mock" ? mock : live;
export { ApiClientError, errorText } from "./client";
