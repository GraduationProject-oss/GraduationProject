"use client";

import { FormLoading } from "@/components/ui/loading";

import { Check, Clock, Globe, Info, MapPin, Minus, TriangleAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Field } from "@/components/accounts/fields";
import { useDashboardUser } from "@/components/layout/dashboard-shell";
import { api, ApiClientError, errorText } from "@/lib/api";
import type { SystemSettings } from "@/lib/api/types";

const timeouts: [number | null, string][] = [
  [60, "ساعة"], [180, "3 ساعات"], [360, "6 ساعات"], [720, "12 ساعة"], [1440, "24 ساعة"], [2880, "يومين"], [4320, "3 أيام"], [null, "من غير انتهاء تلقائي"],
];
// decisions.md, "Admin permissions currently specified by OpenAPI": shown, not edited (DEC-06, DEC-16).
const permissions: [string, boolean, boolean, boolean][] = [
  ["قراءة المستخدمين والصيدليات والطلبات والتقييمات والسجل", true, true, true],
  ["التحليلات وتنزيل التقارير", true, true, true],
  ["إنشاء حسابات الصيدليات", true, true, false],
  ["إيقاف وتفعيل الحسابات", true, true, false],
  ["تعديل الإعدادات", true, true, false],
];

type Errors = Partial<Record<"serviceAreaCity" | "latitude" | "longitude" | "distributionRadiusMeters" | "requestTimeoutMinutes" | "defaultTimezone", string>>;

/** Platform settings (WEB-09, screens/03-web-admin/09): the contract `SystemSettings` fields. */
export default function AdminSettingsPage() {
  const admin = useDashboardUser();
  const canWrite = admin?.adminRole === "ADMIN" || admin?.adminRole === "SUPER_ADMIN";
  const [saved, setSaved] = useState<SystemSettings>();
  const [draft, setDraft] = useState<SystemSettings>();
  const [loadError, setLoadError] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    api.adminSettings().then((value) => { if (!ignore) { setSaved(value); setDraft(value); setLoadError(false); } })
      .catch(() => { if (!ignore) setLoadError(true); });
    return () => { ignore = true; };
  }, [attempt]);

  if (loadError) return <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
    <p>تعذّر تحميل الإعدادات. <button className="pf-link" onClick={() => setAttempt((n) => n + 1)}>إعادة المحاولة</button></p></div>;
  if (!draft || !saved) return <FormLoading />;

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<SystemSettings>) => { setDraft({ ...draft, ...patch }); setNote(undefined); };
  const center = draft.serviceAreaCenter ?? { latitude: 0, longitude: 0 };
  const radius = draft.distributionRadiusMeters ?? 5000;
  const timeoutOptions = timeouts.some(([value]) => value === draft.requestTimeoutMinutes) ? timeouts
    : [[draft.requestTimeoutMinutes ?? null, draft.requestTimeoutMinutes + " دقيقة"] as [number | null, string], ...timeouts];

  function validate(): Errors {
    const found: Errors = {};
    if (!draft?.serviceAreaCity || draft.serviceAreaCity.trim().length < 2) found.serviceAreaCity = "اكتب اسم المنطقة.";
    if (!Number.isFinite(center.latitude) || Math.abs(center.latitude!) > 90) found.latitude = "خط العرض بين ‎-90 و 90.";
    if (!Number.isFinite(center.longitude) || Math.abs(center.longitude!) > 180) found.longitude = "خط الطول بين ‎-180 و 180.";
    if (!draft?.defaultTimezone?.includes("/")) found.defaultTimezone = "استخدم اسم منطقة زمنية زي Africa/Cairo.";
    return found;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length || !draft) return;
    setPending(true);
    setNote(undefined);
    try {
      const value = await api.updateSettings({ ...draft, serviceAreaCity: draft.serviceAreaCity?.trim() });
      setSaved(value);
      setDraft(value);
      setNote({ text: "تم حفظ الإعدادات. التوزيع الجديد بيطبق على الطلبات الجاية، والمهلة بتطبق على الطلبات المفتوحة كمان." });
    } catch (err) {
      const fields = err instanceof ApiClientError ? err.details ?? [] : [];
      const mapped: Errors = {};
      for (const detail of fields) {
        const key = detail.field?.split(".").at(-1) as keyof Errors | undefined;
        if (key) mapped[key] = detail.message;
      }
      setErrors(mapped);
      setNote({ text: errorText(err, "تعذّر حفظ الإعدادات. حاول تاني."), error: true });
    } finally {
      setPending(false);
    }
  }

  return <form className="pf-accounts-page" onSubmit={save} noValidate>
    {note && <div role={note.error ? "alert" : "status"} className={note.error ? "pf-note pf-note-error" : "pf-note pf-note-success"}>
      {note.error ? <TriangleAlert size={18} /> : <Check size={18} />}{note.text}</div>}
    {!canWrite && <div className="pf-note pf-note-warning"><Info size={18} />دور SUPPORT يقدر يشوف الإعدادات بس، والتعديل للـ ADMIN والـ SUPER_ADMIN.</div>}
    <fieldset disabled={!canWrite || pending} className="pf-settings-grid">
      <section className="pf-panel">
        <div className="pf-panel-head"><div><h2>توزيع الطلبات</h2><p>مين يستقبل طلب المريض؟ (DEC-11)</p></div></div>
        <div className="pf-range">
          <label className="pf-range-head" htmlFor="radius"><span>نطاق البحث حول موقع الطلب</span>
            <strong>{(radius / 1000).toLocaleString("ar-EG")} كم</strong></label>
          <input id="radius" type="range" min={500} max={20_000} step={500} value={radius}
            onChange={(event) => set({ distributionRadiusMeters: Number(event.target.value) })} />
          <small><span>0.5 كم</span><span>20 كم</span></small>
        </div>
        <div className="pf-toggle-row"><div>الصيدليات الموقوفة أو اللي ما كملتش ملفها ما بتستقبلش طلبات<small>قاعدة ثابتة في التوزيع (BE-07)</small></div></div>
      </section>
      <section className="pf-panel">
        <div className="pf-panel-head"><div><h2>انتهاء الطلبات</h2><p>الطلب اللي ما وصلوش أي رد بيبقى &quot;منتهي&quot; بعد المدة دي (DEC-07)</p></div></div>
        <div className="pf-field">
          <label htmlFor="timeout">انتهاء الطلب بدون أي رد</label>
          <div className="pf-input"><Clock aria-hidden size={18} />
            <select id="timeout" className="w-full bg-transparent outline-none" value={draft.requestTimeoutMinutes ?? ""}
              onChange={(event) => set({ requestTimeoutMinutes: event.target.value ? Number(event.target.value) : null })}>
              {timeoutOptions.map(([value, label]) => <option key={label} value={value ?? ""}>{label}</option>)}
            </select>
          </div>
          {errors.requestTimeoutMinutes && <small className="pf-field-error">{errors.requestTimeoutMinutes}</small>}
        </div>
        <div className="pf-hint"><Info size={16} /><span>مدد الحجز المتاحة للصيدلية (30 دقيقة لحد 24 ساعة) وسياسة الصيدليات المقفولة لسه مقترحات مستنية اعتماد قائد المشروع، فمش بتتعدل من هنا.</span></div>
      </section>
      <section className="pf-panel">
        <div className="pf-panel-head"><div><h2>المنطقة واللغة</h2><p>مركز منطقة الخدمة والمنطقة الزمنية للمواعيد</p></div></div>
        <Field label="منطقة الخدمة" icon={MapPin} value={draft.serviceAreaCity ?? ""} maxLength={100} error={errors.serviceAreaCity}
          onChange={(event) => set({ serviceAreaCity: event.target.value })} />
        <div className="pf-field-row">
          <Field label="خط العرض للمركز" type="number" step="any" dir="ltr" value={center.latitude ?? ""} error={errors.latitude}
            onChange={(event) => set({ serviceAreaCenter: { ...center, latitude: event.target.valueAsNumber } })} />
          <Field label="خط الطول للمركز" type="number" step="any" dir="ltr" value={center.longitude ?? ""} error={errors.longitude}
            onChange={(event) => set({ serviceAreaCenter: { ...center, longitude: event.target.valueAsNumber } })} />
        </div>
        <Field label="المنطقة الزمنية" icon={Globe} dir="ltr" value={draft.defaultTimezone ?? ""} error={errors.defaultTimezone}
          onChange={(event) => set({ defaultTimezone: event.target.value.trim() })} />
      </section>
      <section className="pf-panel">
        <div className="pf-panel-head"><div><h2>صلاحيات الإدارة</h2><p>اللي يقدر يعمله كل دور حسب العقد (DEC-06). للعرض بس.</p></div></div>
        <table className="pf-matrix"><thead><tr><th>الصلاحية</th><th>SUPER_ADMIN</th><th>ADMIN</th><th>SUPPORT</th></tr></thead>
          <tbody>{permissions.map(([label, ...roles]) => <tr key={label}><td>{label}</td>
            {roles.map((allowed, i) => <td key={i}>{allowed ? <Check size={16} aria-label="مسموح" /> : <Minus size={16} data-no aria-label="غير مسموح" />}</td>)}
          </tr>)}</tbody>
        </table>
      </section>
    </fieldset>
    {canWrite && <div className="pf-save-bar">
      <button type="button" className="pf-btn pf-btn-outline" disabled={!dirty || pending} onClick={() => { setDraft(saved); setErrors({}); }}>تراجع</button>
      <button type="submit" className="pf-btn pf-btn-primary" disabled={!dirty || pending}><Check size={16} />{pending ? "جاري الحفظ…" : "حفظ التغييرات"}</button>
    </div>}
  </form>;
}
