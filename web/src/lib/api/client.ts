"use client";

import type { ApiErrorBody, ErrorCode } from "./types";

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

export function errorText(error: unknown, fallback: string) {
  if (!(error instanceof ApiClientError)) return fallback;
  switch (error.code) {
    case "ACCOUNT_SUSPENDED": return "الحساب موقوف. تواصل مع إدارة Pharma Finder.";
    case "DUPLICATE_IDENTIFIER": return "البريد الإلكتروني أو رقم الهاتف مسجّل بالفعل.";
    case "FORBIDDEN": return "حسابك لا يملك صلاحية لتنفيذ الإجراء.";
    case "RATE_LIMITED": return "محاولات كثيرة. جرّب مرة تانية بعد شوية.";
    case "VALIDATION_ERROR": return "راجع البيانات وحاول مرة تانية.";
    default: return fallback;
  }
}

let refreshing: Promise<number> | null = null;

async function refreshSession(): Promise<number> {
  const rotate = async () => {
    const current = await fetch("/api/backend/auth/session", { cache: "no-store" });
    if (current.ok) return 200;
    return (await fetch("/api/backend/auth/refresh", { method: "POST" })).status;
  };
  return navigator.locks ? await navigator.locks.request("pf-session-refresh", rotate) : rotate();
}

export type Download = { blob: Blob; filename: string };

export const apiFetch = <T>(path: string, init: RequestInit = {}) =>
  send<T>(path, init, async (res) => (res.headers.get("content-type")?.includes("json") ? await res.json() : undefined) as T);

/** A file from the API (the CSV report), with the server's file name. */
export const apiDownload = (path: string, fallbackName: string) => send<Download>(path, {}, async (res) => ({
  blob: await res.blob(),
  filename: res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? fallbackName,
}));

async function send<T>(path: string, init: RequestInit, read: (res: Response) => Promise<T>, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await fetch("/api/backend" + path.slice("/api".length), { ...init, headers, cache: "no-store" });
  if (res.ok) return read(res);

  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
  const error = body?.error;
  if (res.status === 401 && error?.code === "TOKEN_EXPIRED" && !retried) {
    const job = refreshing ??= refreshSession().finally(() => { refreshing = null; });
    const status = await job;
    if (status === 200) return send(path, init, read, true);
    if (status >= 500) throw new ApiClientError(status, "INTERNAL_ERROR", "تعذّر تحديث الجلسة.");
  }

  const isProtected = !["/api/auth/login", "/api/auth/register", "/api/auth/logout", "/api/auth/session", "/api/auth/recovery", "/api/auth/recovery/confirm"].includes(path);
  if (isProtected && (res.status === 401 || error?.code === "ACCOUNT_SUSPENDED")) {
    const search = new URLSearchParams({ reason: error?.code === "ACCOUNT_SUSPENDED" ? "suspended" : "expired",
      next: location.pathname + location.search });
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/sign-in?" + search);
  }
  throw new ApiClientError(
    res.status, error?.code ?? "INTERNAL_ERROR", error?.message ?? "حدث خطأ غير متوقع.", error?.requestId, error?.details,
  );
}
