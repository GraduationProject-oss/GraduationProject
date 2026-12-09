"use client";

import { LogOut, Pill } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { clearSession, getSession, SESSION_STORAGE_KEY } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { adminNav, pharmacyNav } from "./nav";

const noopSubscribe = () => () => {};

/** Shared layout for both dashboards (WEB-01): sidebar navigation, top bar, and sign-out. */
export function DashboardShell({ area, children }: { area: "pharmacy" | "admin"; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Read the stored session without an effect-driven setState; the server snapshot is "no user yet".
  const rawSession = useSyncExternalStore(
    noopSubscribe,
    () => localStorage.getItem(SESSION_STORAGE_KEY),
    () => undefined,
  );
  const user: SessionUser | null = useMemo(() => (rawSession ? (getSession()?.user ?? null) : null), [rawSession]);
  const nav = area === "admin" ? adminNav : pharmacyNav;
  const rootHref = nav[0].href;

  useEffect(() => {
    if (rawSession === null) router.replace(`/sign-in?reason=expired&next=${encodeURIComponent(pathname)}`);
  }, [rawSession, pathname, router]);

  function signOut() {
    clearSession();
    router.replace("/sign-in");
  }

  const current = nav.find((n) => (n.href === rootHref ? pathname === n.href : pathname.startsWith(n.href)));

  return (
    <div className="flex min-h-screen flex-1">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2 px-5 py-5 text-lg font-bold text-white">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary">
            <Pill className="size-4" />
          </span>
          Pharma Finder
        </div>
        <p className="px-5 pb-3 text-xs opacity-70">{area === "admin" ? "لوحة الإدارة" : "لوحة الصيدلية"}</p>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {nav.map((item) => {
            const active = item === current;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent",
                  active && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-card px-6 py-4">
          <h1 className="text-lg font-bold">{current?.label}</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{user?.fullName}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="size-4" />
              خروج
            </Button>
          </div>
        </header>
        <main className="flex-1 space-y-6 p-6">{children}</main>
      </div>
    </div>
  );
}
