"use client";

import { Mail, MailCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Brand } from "@/components/accounts/brand";
import { Field } from "@/components/accounts/fields";
import { api, ApiClientError, errorText } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setPending(true);
    setError(undefined);
    try {
      await api.requestRecovery(email);
      setSentTo(email);
    } catch (err) {
      setError(err instanceof ApiClientError && err.status === 503
        ? "إرسال البريد مش متاح دلوقتي. كلّم إدارة Pharma Finder." : errorText(err, "تعذّر إرسال الرابط. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-first-password">
      {sentTo ? <>
        <div role="status"><h1>راجع بريدك</h1>
          <p className="pf-subtle">لو فيه حساب نشط على <bdi>{sentTo}</bdi>، هيوصلك رابط لاختيار كلمة مرور جديدة. الرابط صالح 15 دقيقة ولمرة واحدة.</p></div>
        <div className="pf-note"><MailCheck size={18} /><span>لو الرسالة ما ظهرتش خلال دقيقة، بُص في الرسائل غير المرغوبة أو ابعت رابط تاني.</span></div>
        <button type="button" className="pf-btn pf-btn-outline pf-btn-large" onClick={() => setSentTo(undefined)}>إرسال رابط تاني</button>
      </> : <>
        <div><h1>نسيت كلمة المرور؟</h1><p className="pf-subtle">اكتب بريد الحساب وهنبعتلك رابط تختار بيه كلمة مرور جديدة.</p></div>
        <form onSubmit={submit} className="pf-first-password-form">
          <Field name="email" label="البريد الإلكتروني" icon={Mail} type="email" dir="ltr" autoComplete="username" required maxLength={255} />
          {error && <div className="pf-note pf-note-error" role="alert"><TriangleAlert size={18} />{error}</div>}
          <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري الإرسال…" : "إرسال الرابط"}</button>
        </form>
      </>}
      <Link className="pf-link" href="/sign-in">الرجوع لتسجيل الدخول</Link>
    </section>
  </main>;
}
