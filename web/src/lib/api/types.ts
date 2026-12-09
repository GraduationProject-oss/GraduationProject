/**
 * Friendly names for the contract types. `schema.d.ts` is generated from delivery-plan/openapi.yaml
 * with `npm run gen:api` — regenerate it whenever the contract changes; never edit it by hand.
 */
import type { components } from "./schema";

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
export type Analytics = S["Analytics"];

export interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}
