import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default function PharmacyLayout({ children }: { children: ReactNode }) {
  return <DashboardShell area="pharmacy">{children}</DashboardShell>;
}
