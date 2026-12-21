"use client";

import { ArrowLeft, KeyRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Brand } from "@/components/accounts/brand";
import { Field, PasswordField, StatusChip } from "@/components/accounts/fields";
import { useSession } from "@/components/accounts/use-session";
import { api, ApiClientError, errorText } from "@/lib/api";

export default function FirstSignInPage() {
  const { user, error: sessionError, retry } = useSession("PHARMACY");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const correctLength = password.length >= 10 && new TextEncoder().encode(password).length <= 72;
  const hasNumber = /[0-9]/.test(password);
  const matches = password === confirmation;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    setError(undefined);
    if (!correctLength || !hasNumber || !matches) return;
    setPending(true);
    try {
      await api.changePassword(password);
      router.replace("/first-setup");
    } catch (err) {
      setError(err instanceof ApiClientError && err.status === 422
        ? "اختَر كلمة مرور مختلفة عن كلمة المرور المؤقتة."
        : errorText(err, "تعذّر تغيير كلمة المرور. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-first-password">
      <div className="pf-steps"><span aria-current="step"><i>1</i> كلمة مرور جديدة</span><b /><span><i>2</i> بيانات الصيدلية</span></div>
      {sessionError ? <p role="alert">تعذّر تحميل الجلسة. <button className="pf-link" onClick={retry}>إعادة المحاولة</button></p>
        : !user ? <p role="status">جاري التحميل…</p>
          : !user.mustChangePassword ? <button type="button" className="pf-btn pf-btn-primary" onClick={() => router.replace(user.profileSetupRequired ? "/first-setup" : "/pharmacy/profile")}>كمّل بيانات الصيدلية</button>
            : <>
              <div><h1>أهلًا بيك يا {user.fullName}</h1><p className="pf-subtle">في أول دخول غيّر كلمة المرور المؤقتة اللي وصلتك على <bdi>{user.email}</bdi>.</p></div>
              <form onSubmit={submit} className="pf-first-password-form">
                <Field label="كلمة المرور المؤقتة" icon={KeyRound} value="••••••••" disabled trailing={<StatusChip tone="good">اتأكدت</StatusChip>} />
                <PasswordField label="كلمة المرور الجديدة" value={password} required autoComplete="new-password"
                  onChange={(e) => setPassword(e.target.value)} error={attempted && (!correctLength || !hasNumber) ? "استخدم 10 أحرف على الأقل ورقمًا، وبحد أقصى 72 بايت." : undefined} />
                <div className="pf-password-progress" aria-hidden="true">
                  {[password.length > 0, correctLength, hasNumber, Boolean(confirmation && matches)].map((state, index) => <span key={index} data-met={state} />)}
                </div>
                <p className="pf-subtle text-xs">{correctLength && "✓ "}10 أحرف على الأقل · {hasNumber && "✓ "}فيها رقم · مختلفة عن المؤقتة</p>
                <PasswordField label="تأكيد كلمة المرور" value={confirmation} required autoComplete="new-password"
                  onChange={(e) => setConfirmation(e.target.value)} error={(attempted || confirmation) && !matches ? "كلمتين المرور مش زي بعض." : undefined} />
                {error && <p className="pf-field-error" role="alert">{error}</p>}
                <div className="pf-setup-footer">
                  <button type="button" className="pf-btn pf-btn-text" onClick={async () => {
                    try { await api.logout(); router.replace("/sign-in"); }
                    catch { setError("تعذّر تسجيل الخروج. حاول تاني."); }
                  }}><LogOut size={18} /> خروج</button>
                  <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري الحفظ…" : "التالي: بيانات الصيدلية"}<ArrowLeft size={18} /></button>
                </div>
              </form>
            </>}
    </section>
    <p className="pf-subtle text-xs">لو كلمة المرور المؤقتة مش شغّالة، استخدم «نسيت كلمة المرور؟» في صفحة الدخول.</p>
  </main>;
}
