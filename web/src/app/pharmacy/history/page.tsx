"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { StatusBadge } from "@/components/requests/status-badge";
import { durationLabel, requestCode } from "@/components/requests/request-fields";
import { offerStatus, ResponseChip } from "@/components/requests/response-status";
import { api } from "@/lib/api";
import type { Page, PharmacyResponse, ResponseQuery } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

const filters = [
  { key: "all", label: "الكل", query: {} },
  { key: "selected", label: "اختاروك", query: { status: "SELECTED" } },
  { key: "expired", label: "انتهت", query: { status: "EXPIRED" } },
  { key: "withdrawn", label: "سحبتها", query: { status: "WITHDRAWN" } },
] as const satisfies readonly { key: string; label: string; query: ResponseQuery }[];
type FilterKey = (typeof filters)[number]["key"];

/** What happened to an offer, read from the server state of the offer and its request (WEB-08). */
function outcome(r: PharmacyResponse) {
  const request = r.request;
  const status = offerStatus(r);
  if (status === "WITHDRAWN") return "سحبت العرض";
  if (request?.selectedThisResponse) {
    return ({ RESERVED: "المريض حجز عندك ولسه ما استلمش", COMPLETED: "المريض استلم من عندك", CANCELLED: "المريض ألغى بعد ما حجز عندك",
      EXPIRED: "الحجز انتهى من غير استلام" } as Record<string, string>)[request.status ?? ""] ?? "المريض اختار عرضك";
  }
  if (request?.status === "CANCELLED") return "المريض ألغى الطلب";
  if (request?.status === "RESERVED" || request?.status === "COMPLETED") return "المريض اختار صيدلية تانية";
  if (status === "EXPIRED") return request?.status === "EXPIRED" ? "الطلب انتهى من غير اختيار" : "عرضك انتهى";
  return "مستني اختيار المريض";
}

/**
 * Request history (WEB-08): every offer this pharmacy sent with its outcome after the patient's
 * selection, completion or cancellation, or expiry. Always read from the server, newest first.
 */
export default function PharmacyHistoryPage() {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [rows, setRows] = useState<PharmacyResponse[]>();
  const [pageInfo, setPageInfo] = useState<Page<PharmacyResponse>["pageInfo"]>();
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const query = filters.find((f) => f.key === filter)!.query;

  useEffect(() => {
    let ignore = false;
    api.myResponses(query).then((page) => {
      if (ignore) return;
      setRows(page.data);
      setPageInfo(page.pageInfo);
      setError(false);
    }).catch(() => { if (!ignore) setError(true); });
    return () => { ignore = true; };
  }, [query, tick]);

  async function loadMore() {
    if (!pageInfo?.nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await api.myResponses({ ...query, cursor: pageInfo.nextCursor });
      setRows((current) => [...(current ?? []), ...page.data]);
      setPageInfo(page.pageInfo);
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  return <div className="grid gap-4">
    <DashboardActions>
      <button type="button" className="pf-btn pf-btn-outline" onClick={refresh}><RefreshCw size={16} />تحديث</button>
    </DashboardActions>
    <div className="pf-account-tabs" aria-label="تصفية السجل">
      {filters.map((f) => <button key={f.key} type="button" aria-pressed={filter === f.key}
        onClick={() => { setRows(undefined); setFilter(f.key); }}>{f.label}</button>)}
    </div>
    {error && <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
      <p>تعذّر تحميل السجل. <button className="pf-link" onClick={refresh}>إعادة المحاولة</button></p></div>}
    <div className="pf-table-card"><div className="pf-table-scroll"><table className="pf-table">
      <thead><tr><th>الطلب</th><th>الدواء</th><th>وقت الرد</th><th>مدة الحجز</th><th>العرض</th><th>الطلب</th><th>النتيجة</th></tr></thead>
      <tbody>
        {!rows && !error && <tr><td colSpan={7} className="pf-table-empty" role="status">جاري تحميل السجل…</td></tr>}
        {rows?.length === 0 && <tr><td colSpan={7} className="pf-table-empty">مفيش ردود هنا لسه.</td></tr>}
        {rows?.map((r) => <tr key={r.id}>
          <td><Link className="pf-link" href={`/pharmacy/inbox/${r.requestId}`}>{requestCode(r.requestId)}</Link></td>
          <td><strong dir="auto">{r.request?.drugName ?? "—"}</strong></td>
          <td>{formatDateTime(r.respondedAt)}</td>
          <td>{durationLabel(r.reservationMinutes)}</td>
          <td><ResponseChip response={r} requestStatus={r.request?.status} /></td>
          <td><StatusBadge status={r.request?.status} /></td>
          <td>{outcome(r)}</td>
        </tr>)}
      </tbody>
    </table></div>
      {pageInfo?.hasMore && <button type="button" className="pf-inbox-more" onClick={loadMore} disabled={loadingMore}>
        {loadingMore ? "جاري التحميل…" : "عرض ردود أقدم"}</button>}
    </div>
  </div>;
}
