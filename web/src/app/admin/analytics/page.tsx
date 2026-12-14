"use client";

import { browser } from "react-dom";
import { CalendarDays, FileSpreadsheet, Info } from "lucide-react";
import { Suspense, use, useState, type FormEvent } from "react";
import {
  cairoToday, DownloadReport, duration, lastDays, LoadError, num, pct, periodLabel, RankBars, StatTile, StatusBreakdown, useAnalytics,
} from "@/components/analytics/analytics";
import { Field } from "@/components/accounts/fields";
import type { Analytics, AnalyticsQuery } from "@/lib/api/types";
import { cairoDayStart } from "@/lib/format";

const sections = [
  { key: "requests", label: "الطلبات والأداء" },
  { key: "users", label: "المستخدمين" },
  { key: "pharmacies", label: "الصيدليات" },
  { key: "medications", label: "الأدوية" },
  { key: "impact", label: "أثر المشروع" },
] as const;
type Section = (typeof sections)[number]["key"];

const cairoDate = (iso: string, shiftMs = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(new Date(iso).getTime() + shiftMs));

function SectionView({ section, data }: { section: Section; data: Analytics }) {
  const { users, pharmacies, requests, medications, performance } = data;
  switch (section) {
    case "requests": return <>
      <div className="pf-stats">
        <StatTile label="معدل النجاح" value={pct(performance.successRate)} info="طلبات وصلها رد صالح (مش مسحوب) ÷ كل الطلبات"
          hint={performance.successRate == null ? "مفيش طلبات في الفترة" : "طلبات وصلها رد صالح ÷ كل الطلبات"} />
        <StatTile label="معدل الإكمال" value={pct(performance.completionRate)} info="طلبات مكتملة ÷ كل الطلبات"
          hint={requests.dataAvailable ? `${num(requests.completed)} من ${num(requests.total)} طلب` : "مفيش طلبات في الفترة"} />
        <StatTile label="متوسط وقت أول رد" value={duration(performance.averageResponseSeconds)}
          hint={performance.averageResponseSeconds == null ? "ما وصلش أي رد في الفترة" : "للطلبات اللي وصلها رد بس"} />
        <StatTile label="إجمالي الطلبات" value={num(requests.total)} hint="الطلبات اللي اتعملت في الفترة" />
      </div>
      <section className="pf-panel"><h2>حالات الطلبات</h2><span className="pf-subtle">بحالتها وقت إنشاء التقرير</span>
        <StatusBreakdown requests={requests} /></section>
    </>;
    case "users": return <div className="pf-stats">
      <StatTile label="إجمالي المرضى" value={num(users.total)} hint="المسجلين لحد نهاية الفترة" />
      <StatTile label="مرضى جدد" value={num(users.new)} hint="سجّلوا خلال الفترة" />
      <StatTile label="مرضى نشطين" value={num(users.active)} info="عملوا طلب أو آخر دخول ليهم كان في الفترة (DEC-15)" hint="طلب أو دخول خلال الفترة" />
      <StatTile label="النشطين شهريًا (MAU)" value={num(users.monthlyActive)} hint="آخر 30 يوم لحد نهاية الفترة" />
    </div>;
    case "pharmacies": return <>
      <div className="pf-stats">
        <StatTile label="إجمالي الصيدليات" value={num(pharmacies.total)} />
        <StatTile label="الحسابات النشطة" value={num(pharmacies.active)} hint="حسب حالة الحساب الحالية" />
        <StatTile label="صيدليات شاركت" value={num(pharmacies.participating)} hint="ردّت مرة واحدة على الأقل في الفترة" />
      </div>
      <div className="pf-dash-grid">
        <section className="pf-panel"><h2>الأكثر نشاطًا</h2><span className="pf-subtle">عدد الردود في الفترة</span>
          <RankBars unit="رد" empty="مفيش ردود في الفترة دي." items={(pharmacies.mostActive ?? []).map((p) => ({ label: p.name ?? "—", value: p.responseCount ?? 0 }))} /></section>
        <section className="pf-panel"><h2>الأعلى تقييمًا</h2><span className="pf-subtle">متوسط تقييمات الفترة وعددها</span>
          {pharmacies.topRated?.length ? <ol className="pf-top-list">{pharmacies.topRated.map((p) => <li key={p.pharmacyId}>
            <bdi>{p.name}</bdi><span>★ {p.rating?.toLocaleString("ar-EG")} <small>({num(p.reviewCount)} تقييم)</small></span></li>)}</ol>
            : <p className="pf-subtle">مفيش تقييمات في الفترة دي.</p>}</section>
      </div>
    </>;
    case "medications": return <div className="pf-dash-grid pf-dash-three">
      <section className="pf-panel"><h2>الأكثر طلبًا</h2>
        <RankBars unit="طلب" empty="مفيش بيانات." items={(medications.mostRequested ?? []).map((m) => ({ label: m.name ?? "—", value: m.count ?? 0 }))} /></section>
      <section className="pf-panel"><h2>الأكثر حجزًا</h2>
        <RankBars unit="حجز" empty="مفيش حجوزات." items={(medications.mostReserved ?? []).map((m) => ({ label: m.name ?? "—", value: m.count ?? 0 }))} /></section>
      <section className="pf-panel"><h2>الأقل توفرًا</h2><span className="pf-subtle">طلبات اتقفلت من غير أي رد</span>
        <RankBars unit="طلب" empty="كل الطلبات المقفولة وصلها رد." items={(medications.mostUnavailable ?? []).map((m) => ({ label: m.name ?? "—", value: m.count ?? 0 }))} />
        <p className="pf-subtle text-xs mt-3">مؤشر تقريبي لصعوبة إيجاد الدواء — النظام ما بيتابعش المخزون.</p></section>
    </div>;
    case "impact": return <div className="pf-hint"><Info size={16} />
      <span>تقليل وقت البحث ورضا المستخدمين محتاجين خط أساس للبحث القديم أو استبيان يتفق عليه قائد المشروع، فمش جزء من مؤشرات الـ API.
        متوسط وقت أول رد ({duration(performance.averageResponseSeconds) ?? "مفيش بيانات"}) وتقييمات الصيدليات هما أقرب مؤشرات متاحة دلوقتي.</span>
    </div>;
  }
}

/** Analytics and reports (WEB-10, screens/03-web-admin/07): one period for the views and the CSV. */
/** The period starts from today's Cairo date, so this view renders only in the browser (no prerendered "now"). */
export default function AdminAnalyticsPage() {
  return <Suspense fallback={<div className="pf-panel pf-table-empty">جاري تحميل التحليلات…</div>}><View /></Suspense>;
}

function View() {
  use(browser("The reporting period starts from the admin's current date."));
  const [period, setPeriod] = useState<AnalyticsQuery>(() => lastDays(30));
  const [section, setSection] = useState<Section>("requests");
  const [rangeError, setRangeError] = useState<string>();
  const { data, error, pending, reload } = useAnalytics(period);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = String(form.get("from") || "");
    const to = String(form.get("to") || "");
    if (!from || !to) return setRangeError("اختار يوم البداية ويوم النهاية.");
    if (to < from) return setRangeError("يوم النهاية لازم يكون بعد البداية.");
    const next = { from: cairoDayStart(from), to: cairoDayStart(to, 1) };
    if (new Date(next.to).getTime() - new Date(next.from).getTime() > 366 * 86_400_000) return setRangeError("الفترة أقصاها سنة.");
    setRangeError(undefined);
    setPeriod(next);
  }

  return <div className="pf-accounts-page">
    <div className="pf-admin-toolbar">
      <form onSubmit={apply} aria-label="فترة التقرير" key={period.from + period.to}>
        <Field name="from" label="من يوم" icon={CalendarDays} type="date" defaultValue={cairoDate(period.from)} max={cairoToday()} />
        <Field name="to" label="لحد يوم" icon={CalendarDays} type="date" defaultValue={cairoDate(period.to, -1)} max={cairoToday()} error={rangeError} />
        <button className="pf-btn pf-btn-outline" type="submit">تطبيق</button>
      </form>
    </div>
    <div className="pf-account-tabs flex-wrap" aria-label="أقسام التحليلات">
      {sections.map((s) => <button type="button" key={s.key} aria-pressed={section === s.key} onClick={() => setSection(s.key)}>{s.label}</button>)}
    </div>
    {error ? <LoadError reload={reload} /> : data
      ? <div className="pf-accounts-page" aria-live="polite"><SectionView section={section} data={data} /></div>
      : <div className="pf-panel pf-table-empty" aria-busy={pending}>جاري حساب المؤشرات…</div>}
    <section className="pf-panel pf-report">
      <div className="pf-panel-head"><div><h2>إنشاء تقرير</h2><p>التقرير بيطابق الأرقام المعروضة لنفس الفترة — من نفس حساب الخادم.</p></div>
        <span className="pf-chip pf-chip-neutral"><FileSpreadsheet size={14} />CSV</span></div>
      <div className="pf-report-row">
        <div><span className="pf-subtle text-xs">الفترة</span><strong>{periodLabel(period)}</strong></div>
        <DownloadReport period={period} className="pf-btn pf-btn-primary" label="إنشاء وتنزيل التقرير" />
      </div>
      <p className="pf-subtle text-xs">كل الأقسام في ملف واحد: المستخدمين والصيدليات والطلبات والأدوية والأداء. القيمة الفاضية معناها &quot;مفيش بيانات&quot;.</p>
    </section>
  </div>;
}
