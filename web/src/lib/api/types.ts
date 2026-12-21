/**
 * Friendly names for the contract types. `schema.d.ts` is generated from delivery-plan/openapi.yaml
 * with `npm run gen:api` — regenerate it whenever the contract changes; never edit it by hand.
 */
import type { components, paths } from "./schema";

type S = components["schemas"];

export type ApiErrorBody = S["Error"];
export type ErrorCode = S["Error"]["error"]["code"];
export type AuthSession = S["AuthSession"];
export type SessionUser = S["SessionUser"];
export type Role = SessionUser["role"];
export type RequestStatus = S["RequestStatus"];
export type DrugRequestSummary = S["DrugRequestSummary"];
export type DrugRequestDetail = S["DrugRequestDetail"];
export type PharmacyResponse = S["PharmacyResponse"];
export type InboxItem = S["InboxItem"];
export type InboxItemDetail = S["InboxItemDetail"];
export type DeviceToken = S["DeviceToken"];
export type InboxQuery = { responded?: "true" | "false"; status?: RequestStatus; cursor?: string };
export type ResponseStatus = PharmacyResponse["status"];
export type ResponseQuery = { open?: "true" | "false"; status?: ResponseStatus; cursor?: string; limit?: string };
export type AdminRequestQuery = { q?: string; status?: RequestStatus; from?: string; to?: string; cursor?: string };
export type Analytics = S["Analytics"];
export type AnalyticsQuery = { from: string; to: string };
export type ScheduleDay = S["ScheduleDay"];
export type PharmacyProfile = S["PharmacyProfile"];
export type PharmacyProfileUpdate = S["PharmacyProfileUpdate"];
export type AdminRole = S["AdminRole"];
export type AdminTeamRow = S["AdminTeamRow"];
export type AdminInvitation = S["AdminInvitation"];
export type AdminPharmacyRow = S["AdminPharmacyRow"];
export type AdminUserRow = S["AdminUserRow"];
export type CredentialsDelivery = S["CredentialsDelivery"];
export type NewPharmacy = paths["/api/admin/pharmacies"]["post"]["requestBody"]["content"]["application/json"];
export type AccountQuery = { q?: string; status?: "ACTIVE" | "SUSPENDED"; cursor?: string; limit?: string };
type Json<P extends keyof paths> = paths[P] extends { get: { responses: { 200: { content: { "application/json": infer T } } } } } ? T : never;
export type Review = S["Review"];
export type ReviewPage = Page<Review> & { summary: Json<"/api/admin/reviews">["summary"] };
export type ReviewSummary = ReviewPage["summary"];
export type ReviewQuery = { pharmacyId?: string; from?: string; to?: string; maxRating?: string; hasComment?: "true" | "false"; cursor?: string };
export type NotificationRecord = S["NotificationRecord"];
export type NotificationPage = Page<NotificationRecord> & { summary: Json<"/api/admin/notifications">["summary"] };
export type NotificationQuery = {
  status?: NotificationRecord["status"]; channel?: NotificationRecord["channel"];
  recipientType?: NotificationRecord["recipientType"]; requestId?: string; cursor?: string;
};
export type SystemSettings = S["SystemSettings"];

export interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}
