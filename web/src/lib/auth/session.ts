"use client";

import type { AuthSession, Role, SessionUser } from "@/lib/api/types";

export const SESSION_STORAGE_KEY = "pf_session";
const STORAGE_KEY = SESSION_STORAGE_KEY;
/** Non-secret routing hint read by src/proxy.ts. The API, not this cookie, enforces access. */
export const ROLE_COOKIE = "pf_role";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
  user: SessionUser;
}

export function saveSession(session: AuthSession) {
  const stored: StoredSession = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: Date.now() + session.expiresIn * 1000,
    user: session.user,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  document.cookie = `${ROLE_COOKIE}=${session.user.role}; Path=/; Max-Age=${session.refreshExpiresIn}; SameSite=Lax`;
}

export function getSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
  document.cookie = `${ROLE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function homeFor(role: Role): string {
  return role === "ADMIN" ? "/admin" : role === "PHARMACY" ? "/pharmacy/inbox" : "/access-denied";
}
