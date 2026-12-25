"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/accounts/brand";
import { useSession } from "@/components/accounts/use-session";
import { api } from "@/lib/api";

export default function PatientAccountPage() {
  const router = useRouter();
  const { user, error, retry } = useSession("PATIENT");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await api.logout();
      router.replace("/sign-in");
      router.refresh();
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-first-password">
      {error ? <><p role="alert">تعذّر تحميل حسابك.</p><button className="pf-link" onClick={retry}>حاول تاني</button></>
        : !user ? <p role="status">جاري تحميل حسابك…</p> : <>
          <h1>أهلًا، {user.fullName}</h1>
          <p>أنت مسجّل دخولك بحساب مريض <bdi>{user.email || user.phone}</bdi></p>
          <p className="pf-subtle">استخدم نفس الحساب في تطبيق Pharma Finder عشان تطلب دواء وتتابع ردود الصيدليات.</p>
          {failed && <p role="alert">تعذّر تسجيل الخروج. حاول تاني.</p>}
          <button className="pf-btn pf-btn-outline pf-btn-large" onClick={logout} disabled={pending}>تسجيل الخروج</button>
        </>}
    </section>
  </main>;
}
