import type { Role, SessionUser } from "@/lib/api/types";

const MOCK_SESSION = "pf_mock_user";

export function saveMockSession(user: SessionUser) {
  localStorage.setItem(MOCK_SESSION, JSON.stringify(user));
  document.cookie = "pf_mock_role=" + user.role + "; Path=/; SameSite=Strict";
}

export function getMockSession(): SessionUser | null {
  try {
    return JSON.parse(localStorage.getItem(MOCK_SESSION) ?? "null") as SessionUser | null;
  } catch {
    return null;
  }
}

export function clearLocalSession() {
  localStorage.removeItem(MOCK_SESSION);
  localStorage.removeItem("pf_session");
}

export function clearMockSession() {
  clearLocalSession();
  document.cookie = "pf_mock_role=; Path=/; Max-Age=0; SameSite=Strict";
}

export function homeFor(role: Role): string {
  return role === "ADMIN" ? "/admin" : role === "PHARMACY" ? "/pharmacy/inbox" : "/access-denied";
}

export function destinationFor(user: SessionUser, next?: string | null) {
  if (user.mustChangePassword) return "/first-sign-in";
  if (user.profileSetupRequired) return "/first-setup";
  const prefix = user.role === "ADMIN" ? "/admin" : user.role === "PHARMACY" ? "/pharmacy" : null;
  if (next && prefix && !/[\\%\x00-\x20]/.test(next) && (next === prefix || next.startsWith(prefix + "/"))) return next;
  return homeFor(user.role);
}
