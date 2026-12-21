"use client";

import { Check, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Brand } from "@/components/accounts/brand";
import { useNewPassword } from "@/components/accounts/new-password";
import { api, ApiClientError, errorText } from "@/lib/api";
import { resetCode } from "@/lib/password";

function subscribe(onChange: () => void) {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

export default function ResetPasswordPage() {
  // The code lives in the fragment, which only the browser can read.
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => null);
  const code = hash === null ? null : resetCode(hash);
  const next = useNewPassword();
  const [state, setState] = useState<"form" | "invalid" | "done">("form");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    if (!code || !next.check()) return;
    setPending(true);
    try {
      await api.confirmRecovery({ ...code, password: next.password });
      setState("done");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) setState("invalid");
      else setError(errorText(err, "تعذّر حفظ كلمة المرور. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-first-password">
      {hash === null ? <p role="status">جاري التحميل…</p>
        : state === "done" ? <>
          <div role="status"><h1>تم تغيير كلمة المرور</h1><p className="pf-subtle">ادخل بكلمة المرور الجديدة. أي جهاز كان داخل بالحساب خرج منه.</p></div>
          <Link className="pf-btn pf-btn-primary pf-btn-large" href="/sign-in"><Check size={18} />تسجيل الدخول</Link>
        </> : !code || state === "invalid" ? <>
          <div role="alert"><h1>الرابط مش صالح</h1><p className="pf-subtle">الرابط انتهت مدته أو اتستخدم قبل كده. اطلب رابط جديد.</p></div>
          <Link className="pf-btn pf-btn-primary pf-btn-large" href="/forgot-password">طلب رابط جديد</Link>
        </> : <>
          <div><h1>كلمة مرور جديدة</h1><p className="pf-subtle">لحساب <bdi>{code.email}</bdi></p></div>
          <form onSubmit={submit} className="pf-first-password-form">
            {next.fields}
            {error && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={18} />{error}</div>}
            <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري الحفظ…" : "حفظ كلمة المرور"}</button>
          </form>
        </>}
    </section>
  </main>;
}
