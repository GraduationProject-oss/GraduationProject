"use client";

import { TableLoading } from "@/components/ui/loading";

import { CalendarDays, Search, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { AccountPager, useAccountList } from "@/components/accounts/account-list";
import { Field } from "@/components/accounts/fields";
import { StatusBadge } from "@/components/requests/status-badge";
import { requestCode } from "@/components/requests/request-fields";
import { api } from "@/lib/api";
import type { AdminRequestQuery, RequestStatus } from "@/lib/api/types";
import { cairoDayStart, formatDateTime } from "@/lib/format";

const statuses: [RequestStatus | undefined, string][] = [
  [undefined, "الكل"], ["PENDING", "في الانتظار"], ["RESPONDED", "وصلته ردود"], ["RESERVED", "محجوز"],
  ["COMPLETED", "مكتمل"], ["CANCELLED", "ملغي"], ["EXPIRED", "منتهي"],
];

/** The Drug Requests page (WEB-06): every request with filters, paging and a link to its full detail. */
export default function AdminRequestsPage() {
  const router = useRouter();
  const list = useAccountList<NonNullable<Awaited<ReturnType<typeof api.adminRequests>>["data"][number]>, AdminRequestQuery>(api.adminRequests);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = String(form.get("from") || "");
    const to = String(form.get("to") || "");
    list.filter({
      q: String(form.get("q")).trim() || undefined,
      from: from ? cairoDayStart(from) : undefined,
      // The end date is inclusive for the admin, so the query runs until the start of the next day.
      to: to ? cairoDayStart(to, 1) : undefined,
    });
  }

  return <div className="pf-accounts-page">
    <div className="pf-request-filters">
      <form role="search" onSubmit={search}>
        <Field name="q" label="البحث" icon={Search} type="search" placeholder="اسم الدواء أو رقم الطلب كامل…" maxLength={100} />
        <Field name="from" label="من يوم" icon={CalendarDays} type="date" />
        <Field name="to" label="لحد يوم" icon={CalendarDays} type="date" />
        <button className="pf-btn pf-btn-outline" type="submit">بحث</button>
      </form>
    </div>
    <div className="pf-account-tabs flex-wrap" aria-label="تصفية حسب الحالة">
      {statuses.map(([value, label]) => <button type="button" key={label} aria-pressed={list.query.status === value}
        onClick={() => list.filter({ status: value })}>{label}</button>)}
    </div>
    {list.error ? <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
      <p>تعذّر تحميل الطلبات. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></p></div>
      : <div className="pf-table-card" aria-busy={list.pending}>
        <div className="pf-table-scroll">
          <table className="pf-table"><thead><tr>
            <th>رقم الطلب</th><th>الدواء</th><th>وقت الإنشاء</th><th>الردود</th><th>الصيدلية المختارة</th><th>الحالة</th>
          </tr></thead><tbody>
            {!list.page && list.pending && <TableLoading columns={6} />}
            {!list.pending && list.page?.data.length === 0 && <tr><td colSpan={6} className="pf-table-empty">مفيش طلبات مطابقة للفلاتر دي.</td></tr>}
            {list.page?.data.map((row) => <tr key={row.id} className="pf-request-row" onClick={() => router.push(`/admin/requests/${row.id}`)}>
              <td><a className="pf-link" href={`/admin/requests/${row.id}`} title={row.id} onClick={(e) => { e.preventDefault(); router.push(`/admin/requests/${row.id}`); }}>
                <bdi>{requestCode(row.id)}</bdi></a></td>
              <td><bdi className="font-semibold">{row.drugName}</bdi></td>
              <td>{formatDateTime(row.createdAt)}</td>
              <td>{row.responseCount ?? 0}{row.activeResponseCount ? <small> · {row.activeResponseCount} سارية</small> : null}</td>
              <td>{row.selectedPharmacyName ?? "—"}</td>
              <td><StatusBadge status={row.status} /></td>
            </tr>)}
          </tbody></table>
        </div>
        <AccountPager noun="طلب" count={list.page?.data.length ?? 0} next={list.page?.pageInfo.hasMore} previous={list.hasPrevious}
          onNext={list.next} onPrevious={list.previous} pending={list.pending} />
      </div>}
  </div>;
}
