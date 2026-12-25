import { expect, it } from "vitest";
import { destinationFor } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/api/types";
import { passwordProblem, resetCode } from "@/lib/password";

const user = (role: SessionUser["role"], extra = {}) => ({ id: "x", role, fullName: "x", ...extra }) as SessionUser;

it("returns only to a path inside the account's own area", () => {
  expect(destinationFor(user("PATIENT"), "/admin/users")).toBe("/account");
  expect(destinationFor(user("ADMIN"), "/admin/users?q=a")).toBe("/admin/users?q=a");
  for (const next of ["//evil.example", "https://evil.example", "/pharmacy/inbox", "/administrator", "/admin\\@evil"]) {
    expect(destinationFor(user("ADMIN"), next)).toBe("/admin");
  }
  expect(destinationFor(user("PHARMACY", { mustChangePassword: true }), "/pharmacy/active")).toBe("/first-sign-in");
});

it("applies the staff password rule", () => {
  expect(passwordProblem("longenough1")).toBeUndefined();
  for (const bad of ["short1", "nodigitshere", "ك".repeat(40) + "1"]) expect(passwordProblem(bad)).toBeTruthy();
});

it("reads a reset code from the fragment", () => {
  const token = "a1".repeat(24);
  expect(resetCode("#email=a%2Bb%40example.test&token=" + token)).toEqual({ email: "a+b@example.test", token });
  for (const bad of ["", "#token=" + token, "#email=a@example.test&token=xyz"]) expect(resetCode(bad)).toBeNull();
});
