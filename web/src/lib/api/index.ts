"use client";

/**
 * The single data source for every screen (WEB-02). Screens call `api.*` and never know whether
 * the answer came from the fixtures or the live service; NEXT_PUBLIC_DATA_SOURCE picks one.
 */
import mocks from "@/mocks/web-02-mocks.json";
import { config } from "@/lib/config";
import { apiFetch, ApiClientError } from "./client";
import type { Analytics, AuthSession, DrugRequestSummary, InboxItem, Page } from "./types";

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const live = {
  login: (body: { email?: string; phone?: string; password: string }) =>
    apiFetch<AuthSession>("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  pharmacyInbox: () => apiFetch<Page<InboxItem>>("/api/pharmacy/inbox"),
  adminRequests: () => apiFetch<Page<DrugRequestSummary>>("/api/admin/requests"),
  adminAnalytics: () => apiFetch<Analytics>("/api/admin/analytics"),
};

const mock: typeof live = {
  async login({ email, password }) {
    await delay();
    if (!password) throw new ApiClientError(400, "VALIDATION_ERROR", "أدخل كلمة المرور.");
    const isAdmin = email?.startsWith("admin");
    return {
      accessToken: "mock-access",
      refreshToken: "mock-refresh",
      expiresIn: 900,
      refreshExpiresIn: 2_592_000,
      tokenType: "Bearer",
      user: isAdmin
        ? { id: "mock-admin", role: "ADMIN", fullName: "مدير النظام", email, adminRole: "SUPER_ADMIN" }
        : { id: "mock-pharmacy", role: "PHARMACY", fullName: "صيدلية النور", email, pharmacyId: mocks.pharmacies[0].id },
    };
  },
  async pharmacyInbox() {
    await delay();
    return mocks.pharmacyInbox as Page<InboxItem>;
  },
  async adminRequests() {
    await delay();
    return mocks.requestList as Page<DrugRequestSummary>;
  },
  async adminAnalytics() {
    await delay();
    return mocks.adminMetricsSample as unknown as Analytics;
  },
};

export const api = config.dataSource === "api" ? live : mock;
export { ApiClientError };
