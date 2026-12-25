"use client";

import { DetailLoading } from "@/components/ui/loading";

import { ArrowRight, MapPin, RefreshCw, Star, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { StatusBadge } from "@/components/requests/status-badge";
import { durationLabel, FullId, Kv, requestCode } from "@/components/requests/request-fields";
import { api, ApiClientError } from "@/lib/api";
import { ResponseChip } from "@/components/requests/response-status";
import { RequestMap } from "@/components/map/request-map";
import type { DrugRequestDetail } from "@/lib/api/types";
import { formatDateTime, formatDistance } from "@/lib/format";

/** One request as the admin sees it (WEB-06): the full id, its state, and every response including expired ones. */
export default function AdminRequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const [state, setState] = useState<{ request?: DrugRequestDetail; missing?: boolean; error?: boolean }>();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let ignore = false;
    api.adminRequest(requestId).then((request) => { if (!ignore) setState({ request }); })
      .catch((err: unknown) => {
        if (!ignore) setState(err instanceof ApiClientError && err.status === 404 ? { missing: true } : { error: true });
      });
    return () => { ignore = true; };
  }, [requestId, tick]);

  const back = <Link href="/admin/requests" className="pf-back"><ArrowRight size={16} />كل الطلبات</Link>;
  if (!state) return <div className="grid gap-4">{back}<div className="pf-panel"><DetailLoading /></div></div>;
  if (state.missing) return <div className="grid gap-4">{back}<div className="pf-note pf-note-warning"><TriangleAlert size={18} /><p>مفيش طلب بالرقم ده.</p></div></div>;
  if (state.error || !state.request) return <div className="grid gap-4">{back}<div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
    <p>تعذّر تحميل الطلب. <button className="pf-link" onClick={() => setTick((n) => n + 1)}>إعادة المحاولة</button></p></div></div>;

  const request = state.request;
  return <div className="grid gap-4">
    <DashboardActions>
      <button type="button" className="pf-btn pf-btn-outline" onClick={() => setTick((n) => n + 1)}><RefreshCw size={16} />تحديث</button>
    </DashboardActions>
    {back}
    <article className="pf-panel pf-request-detail">
      <header className="pf-request-heading">
        <div>
          <span className="pf-request-code">{requestCode(request.id)}</span>
          <h2 dir="auto">{request.drugName}</h2>
          <FullId id={request.id} />
        </div>
        <StatusBadge status={request.status} />
      </header>
      <div className="pf-kv-grid">
        {request.originalDrugName && <Kv label="الاسم الأصلي"><bdi>{request.originalDrugName}</bdi></Kv>}
        <Kv label="وقت الإنشاء">{formatDateTime(request.createdAt)}</Kv>
        <Kv label="آخر تحديث">{formatDateTime(request.updatedAt)}</Kv>
        <Kv label="طريقة الطلب">{request.imageUrl ? "صورة روشتة" : "اسم الدواء"}</Kv>
        {request.location && <Kv label="موقع الطلب">
          <a className="pf-link inline-flex items-center gap-1" target="_blank" rel="noreferrer"
            href={`https://www.openstreetmap.org/?mlat=${request.location.latitude}&mlon=${request.location.longitude}#map=17/${request.location.latitude}/${request.location.longitude}`}>
            <MapPin size={14} /><bdi>{request.location.latitude?.toFixed(5)}, {request.location.longitude?.toFixed(5)}</bdi></a>
        </Kv>}
        {request.expiresAt && <Kv label="نهاية الحجز">{formatDateTime(request.expiresAt)}</Kv>}
        {request.completedAt && <Kv label="وقت الإكمال">{formatDateTime(request.completedAt)}</Kv>}
        {request.cancelledAt && <Kv label="وقت الإلغاء">{formatDateTime(request.cancelledAt)}</Kv>}
        {request.cancellationReason && <Kv label="سبب الإلغاء">{request.cancellationReason}</Kv>}
        {request.expiredAt && <Kv label="وقت الانتهاء">{formatDateTime(request.expiredAt)}</Kv>}
      </div>
      {request.location && <section className="pf-request-section">
        <h3>على الخريطة</h3>
        <RequestMap location={request.location} responses={request.responses ?? []} />
      </section>}
      <section className="pf-request-section">
        <h3>ردود الصيدليات ({request.responses?.length ?? 0})</h3>
        {!request.responses?.length ? <p className="pf-subtle text-sm">لسه مفيش صيدلية ردّت على الطلب ده.</p>
          : <div className="pf-table-card"><div className="pf-table-scroll"><table className="pf-table"><thead><tr>
            <th>الصيدلية</th><th>المسافة</th><th>التقييم</th><th>مدة الحجز</th><th>وقت الرد</th><th>ينتهي</th><th>الحالة</th>
          </tr></thead><tbody>
            {request.responses.map((response) => {
              return <tr key={response.id}>
                <td><strong>{response.pharmacy?.name ?? "—"}</strong>{response.pharmacy?.phone && <small className="block"><bdi>{response.pharmacy.phone}</bdi></small>}</td>
                <td>{formatDistance(response.pharmacy?.distanceMeters)}</td>
                <td><span className="inline-flex items-center gap-1"><Star size={13} />{response.pharmacy?.rating?.toFixed(1) ?? "—"}</span></td>
                <td>{durationLabel(response.reservationMinutes)}</td>
                <td>{formatDateTime(response.respondedAt)}</td>
                <td>{formatDateTime(response.expiresAt)}</td>
                <td><ResponseChip response={response} /></td>
              </tr>;
            })}
          </tbody></table></div></div>}
      </section>
      {request.review && <section className="pf-request-section">
        <h3>تقييم المريض</h3>
        <p className="text-sm"><span className="inline-flex items-center gap-1 font-bold"><Star size={14} />{request.review.rating} / 5</span>
          {request.review.pharmacyName && <> · {request.review.pharmacyName}</>}</p>
        {request.review.comment && <p className="text-sm">{request.review.comment}</p>}
      </section>}
    </article>
  </div>;
}
