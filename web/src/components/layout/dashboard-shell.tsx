"use client";

import { Bell, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Brand } from "@/components/accounts/brand";
import { useSession } from "@/components/accounts/use-session";
import { api } from "@/lib/api";
import { unregisterPush } from "@/lib/push";
import type { SessionUser } from "@/lib/api/types";
import { adminNav, pharmacyNav, type NavItem } from "./nav";

const DashboardContext = createContext<{ user?: SessionUser; actions: HTMLElement | null }>({ actions: null });

export function DashboardActions({ children }: { children: ReactNode }) {
  const { actions } = useContext(DashboardContext);
  return actions ? createPortal(children, actions) : null;
}

export function useDashboardUser() {
  return useContext(DashboardContext).user;
}

const subtitles: Record<string, string> = {
  "/admin/users": "إدارة حسابات المرضى وحالة الوصول",
  "/admin/admins": "حسابات المشرفين والدعم الفني وصلاحياتهم",
  "/admin/pharmacies": "إدارة حسابات الصيدليات في سوهاج ومتابعة إرسال بيانات الدخول",
  "/pharmacy/profile": "البيانات دي بتظهر للمرضى بعد ما ترد على طلباتهم",
  "/pharmacy/inbox": "طلبات المرضى اللي وصلت لصيدليتك حسب نطاق التوزيع",
  "/admin/requests": "متابعة كل طلبات الأدوية وحالتها والردود عليها",
};

/**
 * The URL is only known at request time on dynamic routes (/pharmacy/inbox/{id}, /admin/requests/{id}),
 * so the parts that read it stream in behind their own Suspense boundaries while the shell prerenders.
 */
function NavLinks({ nav }: { nav: NavItem[] }) {
  const current = useCurrentItem(nav);
  return nav.map((item) => (
    <Link key={item.href} href={item.href} aria-current={current === item ? "page" : undefined}>
      <item.icon size={19} aria-hidden />{item.label}
    </Link>
  ));
}

function PageTitle({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  const current = useCurrentItem(nav);
  return <><h1>{current?.label}</h1>{subtitles[pathname] && <p className="pf-subtle">{subtitles[pathname]}</p>}</>;
}

function useCurrentItem(nav: NavItem[]) {
  const pathname = usePathname();
  return nav.find((item) => item.href === pathname || (item.href !== "/admin" && pathname.startsWith(item.href + "/")));
}

export function DashboardShell({ area, children }: { area: "pharmacy" | "admin"; children: ReactNode }) {
  const router = useRouter();
  const { user, error, retry } = useSession(area === "admin" ? "ADMIN" : "PHARMACY");
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const nav = (area === "admin" ? adminNav : pharmacyNav).filter((item) => !item.superAdminOnly || user?.adminRole === "SUPER_ADMIN");
  const gated = user?.role === "PHARMACY" && (user.mustChangePassword || user.profileSetupRequired);
  const ready = Boolean(user && !gated && user.role === (area === "admin" ? "ADMIN" : "PHARMACY"));

  async function signOut() {
    setSigningOut(true);
    try {
      await unregisterPush();
      await api.logout();
      router.replace("/sign-in");
      router.refresh();
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  }

  return (
    <DashboardContext.Provider value={{ user, actions: ready ? actions : null }}>
      <div className="pf-dashboard">
        <aside className="pf-sidebar">
          <Brand subtitle="فارما فايندر · سوهاج" />
          <div className="pf-sidebar-section">{area === "admin" ? "الإدارة" : "الصيدلية"}</div>
          <nav aria-label={area === "admin" ? "لوحة الإدارة" : "لوحة الصيدلية"}>
            <Suspense fallback={nav.map((item) => <Link key={item.href} href={item.href}><item.icon size={19} aria-hidden />{item.label}</Link>)}>
              <NavLinks nav={nav} />
            </Suspense>
          </nav>
          <div className="pf-sidebar-account">
            <div className="pf-sidebar-avatar">{user?.fullName?.replace(/^صيدلية /, "").slice(0, 2) ?? "PF"}</div>
            <div><strong>{user?.fullName}</strong><small>{area === "pharmacy" ? "حساب صيدلية" : user?.adminRole === "SUPPORT" ? "دعم فني" : "إدارة"}</small></div>
            <button type="button" onClick={signOut} disabled={signingOut} aria-label="تسجيل الخروج" title="تسجيل الخروج"><LogOut size={19} /></button>
          </div>
          {signOutError && <p role="alert" className="text-xs text-white">تعذّر تسجيل الخروج. حاول تاني.</p>}
        </aside>
        <div className="pf-dashboard-body">
          <header className="pf-topbar">
            <div><Suspense fallback={<h1 />}><PageTitle nav={nav} /></Suspense></div>
            <div className="pf-topbar-left">
              <Link className="pf-icon-button hidden sm:inline-flex" href={area === "admin" ? "/admin/notifications" : "/pharmacy/notifications"} aria-label="الإشعارات"><Bell size={18} /></Link>
              <div className="pf-topbar-actions" ref={setActions} />
            </div>
          </header>
          <main className="pf-dashboard-content">
            {error ? <div className="pf-panel">تعذّر التحقق من الجلسة. <button className="pf-link" onClick={retry}>إعادة المحاولة</button></div>
              : !ready && <p className="pf-subtle" role="status">جاري التحقق من الجلسة…</p>}
            <div hidden={!ready}>{children}</div>
          </main>
        </div>
      </div>
    </DashboardContext.Provider>
  );
}
