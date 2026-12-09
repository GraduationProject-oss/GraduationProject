"use client";

import { config } from "@/lib/config";
import { clearSession, getSession, saveSession } from "@/lib/auth/session";
import type { ApiErrorBody, AuthSession, ErrorCode } from "./types";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly requestId?: string,
    public readonly details?: { field?: string; message?: string }[],
  ) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const session = getSession();
  if (!session) return false;
  const res = await fetch(`${config.apiUrl}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  if (!res.ok) return false;
  saveSession((await res.json()) as AuthSession);
  return true;
}

function expireSession() {
  clearSession();
  // A full page load is intended here: it drops every in-memory cache tied to the old session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (typeof window !== "undefined") window.location.assign("/sign-in?reason=expired");
}

/**
 * Calls the Express API with the bearer token. On `401 TOKEN_EXPIRED` it refreshes once and retries,
 * as the contract describes; if that fails the session ends and the user is sent to sign-in.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (session) headers.set("Authorization", `Bearer ${session.accessToken}`);
  headers.set("Accept-Language", "ar-EG");

  const res = await fetch(`${config.apiUrl}${path}`, { ...init, headers });

  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;

  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
  const error = body?.error;

  if (res.status === 401 && error?.code === "TOKEN_EXPIRED" && !retried) {
    refreshing ??= refreshTokens().finally(() => (refreshing = null));
    if (await refreshing) return apiFetch<T>(path, init, true);
    expireSession();
  } else if (res.status === 401 && session) {
    expireSession();
  }

  throw new ApiClientError(
    res.status,
    error?.code ?? "INTERNAL_ERROR",
    error?.message ?? "حدث خطأ غير متوقع.",
    error?.requestId,
    error?.details,
  );
}
