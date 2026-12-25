"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Brand } from "@/components/accounts/brand";
import { Field, PasswordField } from "@/components/accounts/fields";
import { api, ApiClientError, errorText } from "@/lib/api";
import { destinationFor } from "@/lib/auth/session";
import { config } from "@/lib/config";

export default function RegisterPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName")).trim();
    const identifier = String(data.get("identifier")).trim();
    const password = String(data.get("password"));
    const email = identifier.includes("@");
    const phone = identifier.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
      .replace(/[\s().-]/g, "").replace(/^00/, "+").replace(/^0/, "+20");
    const issues: Record<string, string> = {};
    if (!fullName) issues.fullName = "اكتب اسمك بالكامل.";
    if (email ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) : !/^\+[1-9]\d{7,14}$/.test(phone)) {
      issues.identifier = "اكتب بريد إلكتروني صحيح أو رقم موبايل مصري أو دولي بكود البلد.";
    }
    if (new TextEncoder().encode(password).length > 72) issues.password = "كلمة المرور طويلة. استخدم كلمة أقصر.";
    if (password !== data.get("confirm")) issues.confirm = "كلمتا المرور مش متطابقتين.";
    setErrors(issues);
    if (Object.keys(issues).length) return;
    setPending(true);
    try {
      const user = await api.register({ fullName, password, ...(email ? { email: identifier.toLowerCase() } : { phone }) });
      router.replace(destinationFor(user));
      router.refresh();
    } catch (err) {
      const field = err instanceof ApiClientError && err.code === "DUPLICATE_IDENTIFIER" ? "identifier" : "form";
      setErrors({ [field]: errorText(err, "تعذّر إنشاء الحساب. حاول تاني.") });
      setPending(false);
    }
  }

  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-first-password">
      <div><h1>إنشاء حساب مريض</h1>
        <p className="pf-subtle">{config.dataSource === "mock" ? "تجربة محلية فقط. استخدم بيانات وهمية." : "حساب واحد للموقع وتطبيق الموبايل."}</p></div>
      <form onSubmit={submit} className="pf-first-password-form">
        <Field name="fullName" label="الاسم بالكامل" autoComplete="name" required maxLength={100} error={errors.fullName} />
        <Field name="identifier" label="البريد الإلكتروني أو رقم الموبايل" dir="ltr" autoComplete="username"
          autoCapitalize="none" required maxLength={255} error={errors.identifier} />
        <PasswordField name="password" label="كلمة المرور" autoComplete="new-password" required minLength={8}
          hint="٨ أحرف على الأقل" error={errors.password} />
        <PasswordField name="confirm" label="تأكيد كلمة المرور" autoComplete="new-password" required error={errors.confirm} />
        {errors.form && <div role="alert" className="pf-note pf-note-error">{errors.form}</div>}
        <button className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري إنشاء الحساب…" : "إنشاء الحساب"}</button>
      </form>
      <Link className="pf-link" href="/sign-in">عندك حساب؟ سجّل دخولك</Link>
    </section>
  </main>;
}
