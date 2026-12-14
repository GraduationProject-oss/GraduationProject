"use client";

import { Check } from "lucide-react";
import { Brand } from "@/components/accounts/brand";
import { ProfileEditor } from "@/components/accounts/profile-editor";
import { useSession } from "@/components/accounts/use-session";

export default function FirstSetupPage() {
  const { user, error, retry } = useSession("PHARMACY");
  return <main className="pf-auth-centered pf-setup"><Brand />
    <section className="pf-auth-card pf-setup-card">
      <header className="pf-setup-heading">
        <div><h1>كمّل بيانات الصيدلية</h1><p className="pf-subtle">المرضى هيشوفوا البيانات دي بعد ما ترد على طلباتهم. تقدر تعدّلها بعدين من «الملف ومواعيد العمل».</p></div>
        <div className="pf-steps"><span><i><Check size={15} /></i> كلمة مرور جديدة</span><b /><span aria-current="step"><i>2</i> بيانات الصيدلية</span></div>
      </header>
      {error ? <p role="alert">تعذّر تحميل الجلسة. <button className="pf-link" onClick={retry}>إعادة المحاولة</button></p>
        : user && !user.mustChangePassword ? <ProfileEditor setup /> : <p role="status">جاري التحميل…</p>}
    </section>
  </main>;
}
