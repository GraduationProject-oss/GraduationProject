"use client";

import { Clock3, Mail, ShieldCheck, Store, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Brand, SignInArtwork } from "@/components/accounts/brand";
import { Field, PasswordField } from "@/components/accounts/fields";
import { api, ApiClientError, errorText } from "@/lib/api";
import { destinationFor } from "@/lib/auth/session";
import { config } from "@/lib/config";

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const expired = params.get("reason") === "expired";
  const suspended = params.get("reason") === "suspended";
  const [error, setError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const identifier = String(values.get("identifier")).trim();
    return signIn(identifier, String(values.get("password")), values.has("remember"));
  }

  async function signIn(identifier: string, password: string, remember: boolean, next = params.get("next")) {
    if (pending) return;
    setPending(true);
    setError(undefined);
    setPasswordError(undefined);
    try {
      const session = await api.login({
        ...(identifier.includes("@") ? { email: identifier } : { phone: identifier }),
        password, remember,
      });
      router.replace(destinationFor(session, next));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setPasswordError("البريد الإلكتروني أو رقم الموبايل أو كلمة المرور غير صحيحة.");
      } else {
        setError(errorText(err, "تعذّر تسجيل الدخول. جرّب تاني."));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="pf-auth-split">
      <section className="pf-sign-in">
        <div className="pf-mobile-brand"><Brand subtitle="سوهاج" /></div>
        {expired && <div className="pf-note pf-note-warning"><Clock3 size={18} /><div><strong>انتهت جلستك</strong><p>سجّل دخولك تاني عشان ترجع للصفحة اللي كنت فاتحها.</p></div></div>}
        {(error || suspended) && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={18} /><span>{error ?? "الحساب موقوف. تواصل مع إدارة Pharma Finder."}</span></div>}
        <div>
          <h1>{expired ? "سجّل دخولك تاني" : "تسجيل الدخول"}</h1>
          <p className="pf-subtle">استخدم بيانات حسابك على الموقع أو التطبيق.</p>
        </div>
        <form onSubmit={onSubmit} className="pf-sign-in-form">
          <Field name="identifier" id="identifier" label="البريد الإلكتروني أو رقم الموبايل" icon={Mail}
            dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={255} />
          <PasswordField name="password" id="password" label="كلمة المرور" autoComplete="current-password" required error={passwordError} />
          <div className="pf-sign-in-options">
            <label className="pf-check"><input type="checkbox" name="remember" defaultChecked /> تذكرني على الجهاز ده</label>
            <Link className="pf-link" href="/forgot-password">نسيت كلمة المرور؟</Link>
          </div>
          <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري تسجيل الدخول…" : "تسجيل الدخول"}</button>
        </form>
        <p>معندكش حساب؟ <Link className="pf-link" href="/register">إنشاء حساب مريض</Link></p>
        <details className="pf-account-help">
          <summary className="pf-link">إزاي أفتح حساب صيدلية أو إدارة؟</summary>
          <p><strong>صيدلية؟</strong> تواصل مع إدارة Pharma Finder في سوهاج باسم الصيدلية والبريد ورقم الموبايل. هتوصلك كلمة مرور مؤقتة على البريد، وغيّرها أول مرة تدخل.</p>
          <p><strong>عضو في الإدارة؟</strong> اطلب دعوة من المشرف العام.</p>
        </details>
        {config.dataSource === "mock" && (
          <section className="pf-demo-login" aria-label="تجربة لوحات التحكم">
            <p className="pf-subtle">جرّب ببيانات تجريبية على الجهاز ده من غير كلمة مرور</p>
            <div>
              <button type="button" className="pf-btn pf-btn-outline" disabled={pending}
                onClick={() => signIn("admin@example.com", "demo", false, "/admin/pharmacies")}>
                <ShieldCheck size={17} aria-hidden /> إدارة الصيدليات
              </button>
              <button type="button" className="pf-btn pf-btn-outline" disabled={pending}
                onClick={() => signIn("pharmacy@example.com", "demo", false, "/pharmacy/inbox")}>
                <Store size={17} aria-hidden /> طلبات الصيدلية
              </button>
            </div>
          </section>
        )}
      </section>
      <SignInArtwork />
    </main>
  );
}
