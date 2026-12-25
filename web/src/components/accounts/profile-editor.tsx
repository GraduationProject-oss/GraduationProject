"use client";

import { FormLoading } from "@/components/ui/loading";

import { Check, Info, Lock, MapPin, MessageCircle, Phone, SquarePlus, TriangleAlert, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { api, ApiClientError, errorText } from "@/lib/api";
import type { PharmacyProfile, ScheduleDay } from "@/lib/api/types";
import { Field, StatusChip } from "./fields";
import { LocationPicker, parsePin, type LocationValue } from "./location-picker";
import { ScheduleEditor, scheduleError, weekSchedule } from "./schedule";

type Draft = {
  name: string; managerName: string; phone: string; whatsapp: string; address: string;
  pin: LocationValue; schedule: ScheduleDay[];
};

function makeDraft(profile: PharmacyProfile): Draft {
  return {
    name: profile.name ?? "", managerName: profile.managerName ?? "", phone: profile.phone ?? "",
    whatsapp: profile.whatsapp ?? "", address: profile.address ?? "",
    pin: { latitude: profile.latitude?.toString() ?? "", longitude: profile.longitude?.toString() ?? "" },
    schedule: weekSchedule(profile.schedule),
  };
}

export function ProfileEditor({ setup = false }: { setup?: boolean }) {
  const [profile, setProfile] = useState<PharmacyProfile>();
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let ignore = false;
    api.pharmacyProfile().then((result) => { if (!ignore) setProfile(result); })
      .catch(() => { if (!ignore) setLoadError(true); });
    return () => { ignore = true; };
  }, [reload]);

  if (loadError) return <div className="pf-note pf-note-error" role="alert">تعذّر تحميل بيانات الصيدلية.
    <button className="pf-link" onClick={() => { setLoadError(false); setReload((n) => n + 1); }}>إعادة المحاولة</button>
  </div>;
  if (!profile) return <FormLoading />;
  return <ProfileForm initial={profile} setup={setup} />;
}

function ProfileForm({ initial, setup }: { initial: PharmacyProfile; setup: boolean }) {
  const router = useRouter();
  const [profile, setProfile] = useState(initial);
  const [form, setForm] = useState(() => makeDraft(initial));
  const [pending, setPending] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [invalidField, setInvalidField] = useState<string>();
  const [pinError, setPinError] = useState<string>();

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setForm((state) => ({ ...state, [key]: value }));
    setSaved(false);
    if (key === invalidField) setInvalidField(undefined);
    if (key === "pin") setPinError(undefined);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const pin = parsePin(form.pin);
    setSaved(false);
    setShowErrors(true);
    setError(undefined);
    setInvalidField(undefined);
    setPinError(undefined);
    if (form.schedule.some(scheduleError)) {
      setError("فيه خطأ في مواعيد العمل. راجع الأوقات قبل الحفظ.");
      return;
    }
    if (pin.latitude == null || pin.longitude == null) {
      setPinError("حدّد خط العرض وخط الطول لموقع الصيدلية.");
      return;
    }

    setPending(true);
    try {
      const result = await api.updatePharmacyProfile({
        name: form.name, managerName: form.managerName.trim() || null, phone: form.phone,
        whatsapp: form.whatsapp.trim() || null, address: form.address, ...pin, schedule: form.schedule,
      });
      setProfile(result);
      setForm(makeDraft(result));
      setSaved(true);
      setShowErrors(false);
      if (setup && !result.profileSetupRequired) {
        router.replace("/pharmacy/inbox");
        router.refresh();
      }
    } catch (err) {
      if (err instanceof ApiClientError) setInvalidField(err.details?.[0]?.field);
      setError(errorText(err, "تعذّر حفظ البيانات. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setForm(makeDraft(profile));
    setSaved(false);
    setError(undefined);
    setShowErrors(false);
    setPinError(undefined);
    setInvalidField(undefined);
  }

  return (
    <form id="pharmacy-profile-form" onSubmit={save} className={setup ? "pf-setup-form" : "pf-profile-form"}>
      {!setup && <DashboardActions>
        <button type="button" className="pf-btn pf-btn-text" disabled={pending} onClick={reset}>تجاهل التغييرات</button>
        <button type="submit" form="pharmacy-profile-form" className="pf-btn pf-btn-primary" disabled={pending}><Check size={17} />{pending ? "جاري الحفظ…" : "حفظ التغييرات"}</button>
      </DashboardActions>}
      {error && <div className="pf-note pf-note-warning" role="alert"><TriangleAlert size={17} />{error}</div>}
      {saved && <div className="pf-note pf-note-success" role="status"><Check size={17} />تم حفظ بيانات الصيدلية والمواعيد.</div>}
      <div className="pf-profile-grid">
        <section className={setup ? "pf-profile-fields" : "pf-panel pf-profile-fields"}>
          {!setup && <div className="pf-profile-identity">
            <div className="pf-profile-avatar">{profile.name?.replace(/^صيدلية /, "").slice(0, 2)}</div>
            <div><h2>{profile.name}</h2><p className="pf-subtle">{profile.createdAt && "الحساب اتعمل " + new Date(profile.createdAt).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo" })}</p></div>
            <StatusChip tone={profile.isActive ? "good" : "bad"}>{profile.isActive ? "نشطة" : "موقوفة"}</StatusChip>
          </div>}
          {!setup && <div className="pf-two-fields">
            <Field label="اسم الصيدلية" icon={SquarePlus} required value={form.name} maxLength={255} onChange={(e) => change("name", e.target.value)} />
            <Field label="اسم الصيدلي المسؤول" icon={UserRound} value={form.managerName} maxLength={100} onChange={(e) => change("managerName", e.target.value)} />
          </div>}
          <div className="pf-two-fields">
            <Field label="رقم التليفون" icon={Phone} type="tel" dir="ltr" required value={form.phone} maxLength={40}
              error={invalidField === "phone" ? "راجع الرقم أو استخدم رقمًا مختلفًا." : undefined} onChange={(e) => change("phone", e.target.value)} />
            <Field label="رقم الواتساب" icon={MessageCircle} type="tel" dir="ltr" value={form.whatsapp} maxLength={40}
              error={invalidField === "whatsapp" ? "راجع صيغة رقم الواتساب." : undefined} onChange={(e) => change("whatsapp", e.target.value)} />
          </div>
          {!setup && <Field label="البريد الإلكتروني (بيتغيّر من الإدارة)" icon={Lock} dir="ltr" value={profile.email ?? ""} disabled />}
          <Field label="العنوان" icon={MapPin} required value={form.address} maxLength={500} onChange={(e) => change("address", e.target.value)} />
          <LocationPicker value={form.pin} onChange={(value) => change("pin", value)} error={pinError} pinName={form.name} />
        </section>
        <div className={setup ? "" : "pf-panel"}>
          <ScheduleEditor days={form.schedule} onChange={(value) => change("schedule", value)} showErrors={showErrors} />
          {setup && <div className="pf-note mt-4"><Info size={17} />وأنت مقفول مش هتوصلك طلبات.</div>}
        </div>
      </div>
      {setup && <div className="pf-setup-footer">
        <button type="button" className="pf-link" onClick={async () => {
          try { await api.logout(); router.replace("/sign-in"); }
          catch { setError("تعذّر تسجيل الخروج. حاول تاني."); }
        }}>تسجيل الخروج</button>
        <button type="submit" className="pf-btn pf-btn-teal pf-btn-large" disabled={pending}><Check size={17} />{pending ? "جاري الحفظ…" : "حفظ وابدأ استقبال الطلبات"}</button>
      </div>}
    </form>
  );
}
