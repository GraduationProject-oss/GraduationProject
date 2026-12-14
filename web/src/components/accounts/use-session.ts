"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api";
import type { Role, SessionUser } from "@/lib/api/types";

export function useSession(role?: Role) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    // Read at check time rather than with usePathname(), so the dashboard shell can prerender on dynamic routes.
    const pathname = location.pathname;
    api.session().then((session) => {
      if (ignore) return;
      if (role && session.role !== role) {
        router.replace("/access-denied");
      } else if (role === "PHARMACY" && session.mustChangePassword && pathname !== "/first-sign-in") {
        router.replace("/first-sign-in");
      } else if (role === "PHARMACY" && !session.mustChangePassword && session.profileSetupRequired && pathname !== "/first-setup") {
        router.replace("/first-setup");
      } else {
        setUser(session);
      }
    }).catch((err: unknown) => {
      if (ignore) return;
      if (err instanceof ApiClientError && (err.status === 401 || err.code === "ACCOUNT_SUSPENDED")) {
        const next = new URLSearchParams({ reason: err.status === 401 ? "expired" : "suspended", next: pathname + location.search });
        router.replace("/sign-in?" + next);
      } else {
        setError(true);
      }
    });
    return () => { ignore = true; };
  }, [role, router, attempt]);

  return { user, error, retry: () => { setError(false); setAttempt((value) => value + 1); } };
}
