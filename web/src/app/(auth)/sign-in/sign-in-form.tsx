"use client";

import { Clock3, Mail, ShieldCheck, TriangleAlert } from "lucide-react";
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
  const [help, setHelp] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const identifier = String(values.get("identifier")).trim();
    setPending(true);
    setError(undefined);
    setPasswordError(undefined);
    try {
      const session = await api.login({
        ...(identifier.includes("@") ? { email: identifier } : { phone: identifier }),
        password: String(values.get("password")), remember: values.has("remember"),
      });
      router.replace(destinationFor(session, params.get("next")));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setPasswordError("البريد الإلكتروني أو رقم الموبايل أو كلمة المرور غير صحيحة.");
      } else if (err instanceof ApiClientError && err.status === 403 && err.code === "FORBIDDEN") {
        setError("لوحة الويب مخصّصة للصيدليات وفريق الإدارة.");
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
        <div className="pf-mobile-brand"><Brand subtitle="لوحة الصيدليات والإدارة · سوهاج" /></div>
        {expired && <div className="pf-note pf-note-warning"><Clock3 size={18} /><div><strong>انتهت جلستك</strong><p>سجّل دخولك تاني عشان ترجع للصفحة اللي كنت فاتحها.</p></div></div>}
        {(error || suspended) && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={18} /><span>{error ?? "الحساب موقوف. تواصل مع إدارة Pharma Finder."}</span></div>}
        <div>
          <h1>{expired ? "سجّل دخولك تاني" : "تسجيل الدخول"}</h1>
          <p className="pf-subtle">ادخل ببيانات الحساب اللي وصلتلك من الإدارة. هنوديك على لوحتك تلقائيًا حسب نوع حسابك.</p>
        </div>
        <form onSubmit={onSubmit} className="pf-sign-in-form">
          <Field name="identifier" id="identifier" label="البريد الإلكتروني أو رقم الموبايل" icon={Mail}
            dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={255} />
          <PasswordField name="password" id="password" label="كلمة المرور" autoComplete="current-password" required error={passwordError} />
          <div className="pf-sign-in-options">
            <label className="pf-check"><input type="checkbox" name="remember" defaultChecked /> تذكرني على الجهاز ده</label>
            <button type="button" className="pf-link" aria-expanded={help} onClick={() => setHelp((shown) => !shown)}>نسيت كلمة المرور؟</button>
          </div>
          {help && <p className="pf-note">كلّم إدارة Pharma Finder عشان تساعدك تسترجع الدخول لحسابك.</p>}
          <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري تسجيل الدخول…" : "تسجيل الدخول"}</button>
        </form>
        <div className="pf-note"><ShieldCheck size={18} /><span>حسابات الصيدليات بتتعمل من الإدارة. لو معندكش بيانات دخول، كلّم إدارة Pharma Finder في سوهاج.</span></div>
        {config.dataSource === "mock" && <p className="pf-subtle text-xs">وضع تجريبي · <bdi>admin@example.com</bdi> أو <bdi>pharmacy@example.com</bdi> مع أي كلمة مرور.</p>}
      </section>
      <SignInArtwork />
    </main>
  );
}
