"use client";

import { TableLoading } from "@/components/ui/loading";

import { Skeleton } from "@/components/ui/skeleton";
import { Clock, History, RefreshCw, Timer, TriangleAlert, UserCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { durationLabel, requestCode } from "@/components/requests/request-fields";
import { StatusBadge } from "@/components/requests/status-badge";
import { offerStatus, remaining, ResponseChip, useNow } from "@/components/requests/response-status";
import { api } from "@/lib/api";
import type { PharmacyResponse } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

const REFRESH_MS = 30_000;
const SOON_MS = 30 * 60_000;
const timeOnly = new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", timeStyle: "short" });
const time = (iso: string) => timeOnly.format(new Date(iso));

/**
 * Active responses (WEB-07): the pharmacy's offers still in play, soonest deadline first, with the
 * server's expiry time and a countdown. An offer leaves the list at its deadline on this clock and
 * stays out after a refresh because the API applies the same deadline. Reservations by the patient
 * appear at the top.
 */
export default function ActiveResponsesPage() {
  const [rows, setRows] = useState<PharmacyResponse[]>();
  const [ended, setEnded] = useState<PharmacyResponse[]>([]);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const now = useNow();

  useEffect(() => {
    let ignore = false;
    Promise.all([api.myResponses({ open: "true", limit: "100" }), api.myResponses({ open: "false", limit: "5" })])
      .then(([live, closed]) => {
        if (ignore) return;
        setRows(live.data);
        setEnded(closed.data);
        setError(false);
      })
      .catch(() => { if (!ignore) setError(true); });
    return () => { ignore = true; };
  }, [tick]);

  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  const live = (rows ?? []).filter((r) => remaining(r.expiresAt, now) && ["ACTIVE", "SELECTED"].includes(offerStatus(r, now)));
  const reserved = live.filter((r) => r.status === "SELECTED");
  const waiting = live.filter((r) => r.status === "ACTIVE");
  const soon = live.filter((r) => new Date(r.expiresAt).getTime() - now <= SOON_MS);

  return <div className="grid gap-4">
    <DashboardActions>
      <button type="button" className="pf-btn pf-btn-outline" onClick={refresh}><RefreshCw size={16} />تحديث</button>
    </DashboardActions>
    <div className="pf-kpis">
      <Kpi icon={Clock} label="عروض مستنية اختيار المريض" value={error && !rows ? "—" : rows ? waiting.length : undefined} />
      <Kpi icon={UserCheck} label="اختارك المريض" value={error && !rows ? "—" : rows ? reserved.length : undefined} tone="good" />
      <Kpi icon={Timer} label="بتنتهي خلال 30 دقيقة" value={error && !rows ? "—" : rows ? soon.length : undefined} tone="warn" />
    </div>
    {reserved.map((r) => <div key={r.id} className="pf-note pf-note-success items-center">
      <UserCheck size={18} />
      <p className="flex-1"><b>المريض اختار عرضك على {requestCode(r.requestId)} · <bdi>{r.request?.drugName}</bdi>.</b> جهّز الدواء، الحجز ساري لحد {time(r.expiresAt)}.</p>
      <Link className="pf-btn pf-btn-outline" href={`/pharmacy/inbox/${r.requestId}`}>التفاصيل</Link>
    </div>)}
    {error && <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
      <p>تعذّر تحميل الردود. <button className="pf-link" onClick={refresh}>إعادة المحاولة</button></p></div>}
    <div className="pf-table-card"><div className="pf-table-scroll"><table className="pf-table">
      <thead><tr><th>الطلب</th><th>الدواء</th><th>وقت الرد</th><th>مدة الحجز</th><th>ينتهي</th><th>المتبقي</th><th>الحالة</th></tr></thead>
      <tbody>
        {!rows && !error && <TableLoading columns={7} />}
        {rows && !live.length && <tr><td colSpan={7} className="pf-table-empty">
          مفيش عروض سارية دلوقتي. <Link className="pf-link" href="/pharmacy/inbox">افتح الطلبات الواردة</Link></td></tr>}
        {live.map((r) => {
          const total = r.reservationMinutes * 60_000;
          const left = new Date(r.expiresAt).getTime() - now;
          const warn = left <= SOON_MS;
          return <tr key={r.id} data-selected={r.status === "SELECTED" || undefined}>
            <td><Link className="pf-link" href={`/pharmacy/inbox/${r.requestId}`}>{requestCode(r.requestId)}</Link></td>
            <td><strong dir="auto">{r.request?.drugName ?? "—"}</strong></td>
            <td>{time(r.respondedAt)}</td>
            <td>{durationLabel(r.reservationMinutes)}</td>
            <td title={formatDateTime(r.expiresAt)}>{time(r.expiresAt)}</td>
            <td><div className="pf-countdown" data-warn={warn || undefined}>
              <b><bdi>{remaining(r.expiresAt, now)}</bdi>{warn && <small>قرب ينتهي</small>}</b>
              <span className="pf-progress"><span style={{ width: `${Math.max(0, Math.min(100, (left / total) * 100))}%` }} /></span>
            </div></td>
            <td><ResponseChip response={r} now={now} /></td>
          </tr>;
        })}
      </tbody>
    </table></div></div>
    {ended.length > 0 && <section className="pf-panel grid gap-2">
      <div className="flex items-center justify-between"><h2 className="text-sm font-bold">ردود اتقفلت مؤخرًا</h2>
        <Link className="pf-link inline-flex items-center gap-1 text-sm" href="/pharmacy/history"><History size={14} />السجل كامل</Link></div>
      {ended.map((r) => <div key={r.id} className="pf-ended-row">
        <div><strong dir="auto">{r.request?.drugName}</strong><small>{requestCode(r.requestId)} · ردّيت {time(r.respondedAt)} · {durationLabel(r.reservationMinutes)}</small></div>
        <StatusBadge status={r.request?.status} />
      </div>)}
    </section>}
  </div>;
}

function Kpi({ icon: Icon, label, value, tone }: { icon: typeof Clock; label: string; value?: number | "—"; tone?: "good" | "warn" }) {
  return <div className="pf-kpi" data-tone={tone}>
    <div><span>{label}</span><span className="pf-kpi-icon"><Icon size={18} /></span></div>
    {value == null ? <Skeleton className="h-10 w-12" /> : <strong>{value}</strong>}
  </div>;
}
