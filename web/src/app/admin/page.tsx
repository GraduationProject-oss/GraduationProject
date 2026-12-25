"use client";

import { AnalyticsLoading } from "@/components/ui/loading";

import { browser } from "react-dom";
import { ArrowLeft, CircleCheck, Pill, Store, Timer, Users } from "lucide-react";
import Link from "next/link";
import { Suspense, use, useState } from "react";
import {
  DownloadReport, LoadError, num, pct, duration, periodLabel, presets, RankBars, StatTile, StatusBreakdown, useAnalytics,
} from "@/components/analytics/analytics";
import type { AnalyticsQuery } from "@/lib/api/types";

const medicationTabs = [
  { key: "mostRequested", label: "الأكثر طلبًا" },
  { key: "mostReserved", label: "الأكثر حجزًا" },
  { key: "mostUnavailable", label: "الأقل توفرًا" },
] as const;

/** The admin overview (WEB-10, screens/03-web-admin/01) for a preset period. */
/** The period starts from today's Cairo date, so this view renders only in the browser (no prerendered "now"). */
export default function AdminDashboardPage() {
  return <Suspense fallback={<AnalyticsLoading />}><View /></Suspense>;
}

function View() {
  use(browser("The reporting period starts from the admin's current date."));
  const [preset, setPreset] = useState(1);
  const [period, setPeriod] = useState<AnalyticsQuery>(() => presets[1].period());
  const [medications, setMedications] = useState<(typeof medicationTabs)[number]["key"]>("mostRequested");
  const { data, error, pending, reload } = useAnalytics(period);

  function choose(index: number) {
    setPreset(index);
    setPeriod(presets[index].period());
  }

  const rating = new Map(data?.pharmacies.topRated?.map((p) => [p.pharmacyId, p.rating]));

  return <div className="pf-accounts-page">
    <div className="pf-admin-toolbar">
      <div className="pf-account-tabs" aria-label="الفترة">
        {presets.map((p, i) => <button type="button" key={p.label} aria-pressed={preset === i} onClick={() => choose(i)}>{p.label}</button>)}
      </div>
      <div className="flex items-center gap-3">
        <span className="pf-subtle text-sm">{periodLabel(period)}</span>
        <DownloadReport period={period} />
      </div>
    </div>
    {error ? <LoadError reload={reload} /> : !data ? <AnalyticsLoading /> : <>
      <div className="pf-stats" aria-busy={pending}>
        <StatTile label="إجمالي المرضى" icon={<Users size={18} />} value={data ? num(data.users.total) : "…"}
          hint={data && <>جديد {num(data.users.new)} · نشط شهريًا {num(data.users.monthlyActive)}</>} />
        <StatTile label="الصيدليات النشطة" icon={<Store size={18} />} value={data ? `${num(data.pharmacies.active)} / ${num(data.pharmacies.total)}` : "…"}
          hint={data && <>شاركت بردّ واحد على الأقل: {num(data.pharmacies.participating)}</>} />
        <StatTile label="طلبات الفترة" icon={<Pill size={18} />} value={data ? num(data.requests.total) : "…"}
          hint="كل طلب بيتحسب مرة واحدة مهما تعددت الردود" />
        <StatTile label="متوسط أول رد" icon={<Timer size={18} />} value={data ? duration(data.performance.averageResponseSeconds) : "…"}
          hint="من إنشاء الطلب لحد أول رد، للطلبات اللي وصلها رد" />
      </div>
      <div className="pf-dash-grid">
        <section className="pf-panel">
          <h2>حالات الطلبات</h2><span className="pf-subtle">الطلبات اللي اتعملت في الفترة بحالتها دلوقتي</span>
          {data ? <StatusBreakdown requests={data.requests} /> : <p className="pf-subtle">جاري التحميل…</p>}
          {data && <div className="pf-callout"><CircleCheck size={16} />
            {data.performance.successRate == null ? "معدل النجاح: مفيش بيانات للفترة دي."
              : <>معدل النجاح {pct(data.performance.successRate)} — طلبات وصلها رد صالح واحد على الأقل. معدل الإكمال {pct(data.performance.completionRate)}.</>}
          </div>}
        </section>
        <section className="pf-panel">
          <div className="pf-panel-head"><h2>الأدوية</h2>
            <div className="pf-account-tabs" aria-label="ترتيب الأدوية">
              {medicationTabs.map((t) => <button type="button" key={t.key} aria-pressed={medications === t.key} onClick={() => setMedications(t.key)}>{t.label}</button>)}
            </div>
          </div>
          {data ? <RankBars unit="طلب" empty="مفيش أدوية في الفترة دي."
            items={(data.medications[medications] ?? []).map((m) => ({ label: m.name ?? "—", value: m.count ?? 0 }))} />
            : <p className="pf-subtle">جاري التحميل…</p>}
          {medications === "mostUnavailable" && <p className="pf-subtle text-xs mt-3">طلبات اتقفلت من غير أي رد — مؤشر تقريبي لصعوبة إيجاد الدواء، النظام ما بيتابعش المخزون.</p>}
        </section>
        <section className="pf-panel pf-dash-wide">
          <div className="pf-panel-head"><h2>الصيدليات الأكثر نشاطًا</h2>
            <Link className="pf-link inline-flex items-center gap-1 text-sm" href="/admin/analytics">التحليلات والتقارير<ArrowLeft size={14} /></Link></div>
          {data ? <RankBars unit="رد" empty="مفيش صيدليات ردّت في الفترة دي."
            items={(data.pharmacies.mostActive ?? []).map((p) => ({
              label: p.name ?? "—", value: p.responseCount ?? 0,
              extra: rating.has(p.pharmacyId) ? <small className="pf-rating-chip">★ {rating.get(p.pharmacyId)?.toLocaleString("ar-EG")}</small> : null,
            }))} /> : <p className="pf-subtle">جاري التحميل…</p>}
        </section>
      </div>
    </>}
  </div>;
}
