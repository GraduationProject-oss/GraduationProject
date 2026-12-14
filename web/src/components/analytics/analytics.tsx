"use client";

import { Download, Info, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api, errorText } from "@/lib/api";
import type { Analytics, AnalyticsQuery } from "@/lib/api/types";
import { cairoDayStart } from "@/lib/format";

/** Today's date in Cairo as YYYY-MM-DD (the admin's calendar, erd.md conventions). */
export const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

/** A period of whole Cairo days ending with today: `to` is the start of tomorrow, so today counts. */
export function lastDays(days: number): AnalyticsQuery {
  const today = cairoToday();
  return { from: cairoDayStart(today, 1 - days), to: cairoDayStart(today, 1) };
}

export const presets: { label: string; period: () => AnalyticsQuery }[] = [
  { label: "7 أيام", period: () => lastDays(7) },
  { label: "30 يوم", period: () => lastDays(30) },
  { label: "السنة دي", period: () => ({ from: cairoDayStart(cairoToday().slice(0, 4) + "-01-01"), to: cairoDayStart(cairoToday(), 1) }) },
];

const integer = new Intl.NumberFormat("ar-EG");
export const num = (value?: number | null) => (value == null ? "—" : integer.format(value));
export const pct = (fraction?: number | null) =>
  fraction == null ? null : fraction.toLocaleString("ar-EG", { style: "percent", maximumFractionDigits: 1 });
export function duration(seconds?: number | null) {
  if (seconds == null) return null;
  if (seconds < 60) return integer.format(seconds) + " ث";
  if (seconds < 3600) return (seconds / 60).toLocaleString("ar-EG", { maximumFractionDigits: 1 }) + " د";
  return (seconds / 3600).toLocaleString("ar-EG", { maximumFractionDigits: 1 }) + " س";
}
export const periodLabel = (p: AnalyticsQuery) => {
  const day = new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "medium" });
  // `to` is exclusive, so the last shown day is one millisecond earlier.
  return day.format(new Date(p.from)) + " – " + day.format(new Date(new Date(p.to).getTime() - 1));
};

export function useAnalytics(period: AnalyticsQuery) {
  const [data, setData] = useState<Analytics>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { from, to } = period;
  useEffect(() => {
    let ignore = false;
    api.adminAnalytics({ from, to }).then((value) => { if (!ignore) { setData(value); setError(false); } })
      .catch(() => { if (!ignore) setError(true); });
    return () => { ignore = true; };
  }, [from, to, attempt]);
  // The server echoes the period, so a response for an earlier selection is never shown as current.
  const current = data?.period?.from === from && data?.period?.to === to ? data : undefined;
  return { data: current, error, pending: !error && !current, reload: () => { setError(false); setAttempt((n) => n + 1); } };
}

export function LoadError({ reload }: { reload: () => void }) {
  return <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
    <p>تعذّر تحميل المؤشرات. <button className="pf-link" onClick={reload}>إعادة المحاولة</button></p></div>;
}

/** A stat tile: a value, or "No data" with the reason when the denominator is zero (README metrics). */
export function StatTile({ label, value, hint, icon, info }: { label: string; value: string | null; hint?: ReactNode; icon?: ReactNode; info?: string }) {
  return <div className="pf-stat" data-empty={value === null}>
    <div className="pf-stat-head"><span>{label}</span>{icon && <span className="pf-kpi-icon" aria-hidden>{icon}</span>}
      {info && <span className="pf-info" title={info} aria-label={info}><Info size={14} /></span>}</div>
    <strong>{value ?? "مفيش بيانات"}</strong>
    {hint && <small>{hint}</small>}
  </div>;
}

// Validated with the dataviz palette checks (light surface): every adjacent pair passes CVD separation.
// The amber is below 3:1 against white, so each segment is also labelled in the legend with its share.
const statusSegments = [
  { key: "completed", label: "مكتملة", color: "#14978f" },
  { key: "open", label: "لسه مفتوحة", color: "#e8a33d" },
  { key: "expired", label: "منتهية", color: "#d9534f" },
  { key: "cancelled", label: "ملغية", color: "#4a6fd1" },
] as const;

/** Requests created in the period by their current status, as one segmented bar with a labelled legend. */
export function StatusBreakdown({ requests }: { requests: Analytics["requests"] }) {
  const total = requests.total ?? 0;
  if (!total) return <p className="pf-subtle">مفيش طلبات اتعملت في الفترة دي.</p>;
  const values = {
    completed: requests.completed ?? 0, cancelled: requests.cancelled ?? 0, expired: requests.expired ?? 0,
    open: total - (requests.completed ?? 0) - (requests.cancelled ?? 0) - (requests.expired ?? 0),
  };
  return <div className="pf-status-breakdown">
    <div className="pf-segments" role="img" aria-label={statusSegments.map((s) => `${s.label} ${values[s.key]}`).join("، ")}>
      {statusSegments.filter((s) => values[s.key] > 0).map((s) => <span key={s.key} style={{ flexGrow: values[s.key], background: s.color }}
        title={`${s.label}: ${num(values[s.key])} (${pct(values[s.key] / total)})`} />)}
    </div>
    <ul className="pf-legend">
      {statusSegments.map((s) => <li key={s.key}><i style={{ background: s.color }} aria-hidden />{s.label}
        <strong>{num(values[s.key])}</strong><span>{pct(values[s.key] / total)}</span></li>)}
    </ul>
  </div>;
}

/** A ranked list as single-hue horizontal bars with the value at the end (no legend: one series). */
export function RankBars({ items, unit, empty }: { items: { label: string; value: number; extra?: ReactNode }[]; unit: string; empty: string }) {
  if (!items.length) return <p className="pf-subtle">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return <ol className="pf-rank">
    {items.map((item, index) => <li key={item.label + index} title={`${item.label}: ${num(item.value)} ${unit}`}>
      <span className="pf-rank-label"><bdi>{item.label}</bdi>{item.extra}</span>
      <span className="pf-rank-track"><i style={{ width: (item.value / max) * 100 + "%" }} /></span>
      <span className="pf-rank-value">{num(item.value)}</span>
    </li>)}
  </ol>;
}

export function DownloadReport({ period, className = "pf-btn pf-btn-outline", label = "تقرير CSV" }: { period: AnalyticsQuery; className?: string; label?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function download() {
    setPending(true);
    setError(undefined);
    try {
      const file = await api.downloadReport(period);
      const url = URL.createObjectURL(file.blob);
      const link = Object.assign(document.createElement("a"), { href: url, download: file.filename });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorText(err, "تعذّر إنشاء التقرير. حاول تاني."));
    } finally {
      setPending(false);
    }
  }

  return <span className="pf-download">
    <button type="button" className={className} onClick={download} disabled={pending}>
      <Download size={16} />{pending ? "جاري التجهيز…" : label}
    </button>
    {error && <small role="alert" className="pf-field-error">{error}</small>}
  </span>;
}
