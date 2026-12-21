"use client";

import { Check, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useDashboardUser } from "@/components/layout/dashboard-shell";
import { api, ApiClientError, errorText } from "@/lib/api";
import { PasswordField } from "./fields";
import { useNewPassword } from "./new-password";

export function ChangePassword() {
  const user = useDashboardUser();
  const next = useNewPassword();
  const [current, setCurrent] = useState("");
  const [currentError, setCurrentError] = useState<string>();
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNote(undefined);
    setCurrentError(undefined);
    if (!next.check()) return;
    setPending(true);
    try {
      await api.changePassword(next.password, current);
      next.reset();
      setCurrent("");
      setNote({ text: "تم تغيير كلمة المرور. أي جهاز تاني كان داخل بالحساب خرج منه." });
    } catch (err) {
      const field = err instanceof ApiClientError ? err.details?.[0]?.field : undefined;
      if (field === "currentPassword") setCurrentError("كلمة المرور الحالية غير صحيحة.");
      else setNote({ error: true, text: field === "password" ? "اختَر كلمة مرور مختلفة عن الحالية."
        : errorText(err, "تعذّر تغيير كلمة المرور. حاول تاني.") });
    } finally {
      setPending(false);
    }
  }

  return <div className="pf-accounts-page">
    <section className="pf-panel pf-password-panel">
      <div><h2>تغيير كلمة المرور</h2><p className="pf-subtle">حساب <bdi>{user?.email}</bdi></p></div>
      {note && <div role={note.error ? "alert" : "status"} className={"pf-note " + (note.error ? "pf-note-error" : "pf-note-success")}>
        {note.error ? <TriangleAlert size={18} /> : <Check size={18} />}{note.text}</div>}
      <form onSubmit={submit} className="pf-first-password-form">
        <PasswordField label="كلمة المرور الحالية" value={current} required autoComplete="current-password"
          onChange={(event) => setCurrent(event.target.value)} error={currentError} />
        {next.fields}
        <button type="submit" className="pf-btn pf-btn-primary pf-btn-large" disabled={pending}>{pending ? "جاري الحفظ…" : "حفظ كلمة المرور"}</button>
      </form>
    </section>
  </div>;
}
