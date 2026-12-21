import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  History,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden from other administrators. The API enforces it. */
  superAdminOnly?: boolean;
}

export const pharmacyNav: NavItem[] = [
  { href: "/pharmacy/inbox", label: "الطلبات الواردة", icon: Inbox },
  { href: "/pharmacy/active", label: "الردود النشطة", icon: Timer },
  { href: "/pharmacy/history", label: "سجل الطلبات", icon: History },
  { href: "/pharmacy/profile", label: "الملف ومواعيد العمل", icon: Store },
  { href: "/pharmacy/notifications", label: "الإشعارات", icon: Bell },
  { href: "/pharmacy/account", label: "كلمة المرور", icon: KeyRound },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/admin/users", label: "المستخدمون", icon: Users },
  { href: "/admin/pharmacies", label: "الصيدليات", icon: Building2 },
  { href: "/admin/requests", label: "طلبات الأدوية", icon: ClipboardList },
  { href: "/admin/reviews", label: "التقييمات", icon: Star },
  { href: "/admin/analytics", label: "التحليلات والتقارير", icon: BarChart3 },
  { href: "/admin/notifications", label: "سجل الإشعارات", icon: Activity },
  { href: "/admin/settings", label: "الإعدادات", icon: Settings },
  { href: "/admin/admins", label: "فريق الإدارة", icon: ShieldCheck, superAdminOnly: true },
  { href: "/admin/account", label: "كلمة المرور", icon: KeyRound },
];
