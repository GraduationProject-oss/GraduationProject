"use client";

import { Inbox, Lock, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/accounts/brand";
import { StatusChip } from "@/components/accounts/fields";
import { useSession } from "@/components/accounts/use-session";
import { api } from "@/lib/api";
import { destinationFor } from "@/lib/auth/session";

export default function AccessDeniedPage() {
  const { user } = useSession();
  const router = useRouter();
  const [error, setError] = useState(false);
  const pharmacy = user?.role === "PHARMACY";

  async function switchAccount() {
    try {
      await api.logout();
      router.replace("/sign-in");
    } catch {
      setError(true);
    }
  }

  return (
    <main className="pf-auth-centered">
      <Brand />
      <section className="pf-auth-card pf-denied">
        <div className="pf-denied-icon"><Lock size={41} /></div>
        <p className="pf-denied-code" dir="ltr">403 · ACCESS DENIED</p>
        <h1>مش مسموح لك تفتح الصفحة دي</h1>
        <p className="pf-subtle">{pharmacy ? "الصفحة دي خاصة بلوحة الإدارة، وإنت داخل بحساب صيدلية. لو محتاج صلاحية، كلّم المشرف العام." : "حسابك الحالي ملوش صلاحية يفتح الصفحة دي."}</p>
        {user && <div className="pf-current-account"><small>الحساب الحالي</small><span>{user.fullName} <StatusChip tone="good">{pharmacy ? "صيدلية" : "إدارة"}</StatusChip></span></div>}
        <div className="pf-actions-center">
          {user && <Link className="pf-btn pf-btn-primary pf-btn-large" href={destinationFor(user)}><Inbox size={18} />{pharmacy ? "ارجع للطلبات الواردة" : "ارجع للوحة الإدارة"}</Link>}
          <button className="pf-btn pf-btn-outline pf-btn-large" type="button" onClick={switchAccount}><LogOut size={18} /> دخول بحساب تاني</button>
        </div>
        {error && <p role="alert" className="pf-field-error">تعذّر تبديل الحساب. حاول تاني.</p>}
      </section>
    </main>
  );
}
