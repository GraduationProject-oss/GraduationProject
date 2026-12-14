"use client";

import { Bell, Info, KeyRound, Mail, Search, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AccountPager, useAccountList } from "@/components/accounts/account-list";
import { Field, StatusChip } from "@/components/accounts/fields";
import { requestCode } from "@/components/requests/request-fields";
import { api } from "@/lib/api";
import type { NotificationPage, NotificationQuery, NotificationRecord } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

const channels: [NotificationQuery["channel"], string][] = [[undefined, "كل القنوات"], ["PUSH", "Push"], ["EMAIL", "البريد"]];
const statuses: [NotificationQuery["status"], string][] = [[undefined, "كل الحالات"], ["SENT", "تم الإرسال"], ["PENDING", "قيد الإرسال"], ["FAILED", "فشل"]];
const statusView = {
  SENT: { tone: "good", label: "تم الإرسال" }, PENDING: { tone: "warn", label: "قيد الإرسال" }, FAILED: { tone: "bad", label: "فشل" },
} as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return <div className="pf-kpi" data-tone={tone}><div><span>{label}</span></div><strong>{value}</strong></div>;
}

/** The notification delivery log (WEB-09, screens/03-web-admin/08), read-only per BE-07. */
export default function AdminNotificationsPage() {
  const list = useAccountList<NotificationRecord, NotificationQuery>(api.adminNotifications);
  const page = list.page as NotificationPage | undefined;
  const summary = page?.summary;
  const [searchError, setSearchError] = useState<string>();
  const finished = summary ? summary.SENT + summary.FAILED : 0;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("requestId")).trim();
    if (value && !uuid.test(value)) return setSearchError("اكتب رقم الطلب كامل (UUID) من صفحة تفاصيل الطلب.");
    setSearchError(undefined);
    list.filter({ requestId: value || undefined });
  }

  return <div className="pf-accounts-page">
    <div className="pf-kpis" aria-live="polite">
      <Kpi label="إجمالي الإشعارات" value={summary ? (summary.SENT + summary.PENDING + summary.FAILED).toLocaleString("ar-EG") : "…"} />
      <Kpi label="نسبة التسليم" tone="good"
        value={!summary ? "…" : finished ? (summary.SENT / finished).toLocaleString("ar-EG", { style: "percent", maximumFractionDigits: 1 }) : "مفيش بيانات"} />
      <Kpi label="قيد الإرسال" value={summary ? summary.PENDING.toLocaleString("ar-EG") : "…"} />
      <Kpi label="فشلت وتحتاج متابعة" tone={summary?.FAILED ? "bad" : undefined} value={summary ? summary.FAILED.toLocaleString("ar-EG") : "…"} />
    </div>
    <div className="pf-admin-toolbar">
      <form role="search" onSubmit={search}>
        <Field name="requestId" label="رقم الطلب" icon={Search} type="search" dir="ltr" placeholder="xxxxxxxx-xxxx-…" error={searchError} />
        <button className="pf-btn pf-btn-outline" type="submit">بحث</button>
      </form>
      <div className="pf-field">
        <label htmlFor="recipient-type">المستلم</label>
        <select id="recipient-type" className="pf-select" value={list.query.recipientType ?? ""}
          onChange={(event) => list.filter({ recipientType: (event.target.value || undefined) as NotificationQuery["recipientType"] })}>
          <option value="">الكل</option><option value="PHARMACY">الصيدليات</option><option value="USER">المرضى</option>
        </select>
      </div>
    </div>
    <div className="flex flex-wrap gap-3">
      <div className="pf-account-tabs" aria-label="تصفية حسب القناة">
        {channels.map(([value, label]) => <button type="button" key={label} aria-pressed={list.query.channel === value}
          onClick={() => list.filter({ channel: value })}>{label}</button>)}
      </div>
      <div className="pf-account-tabs flex-wrap" aria-label="تصفية حسب الحالة">
        {statuses.map(([value, label]) => <button type="button" key={label} aria-pressed={list.query.status === value}
          onClick={() => list.filter({ status: value })}>{label}
          {value && summary && <span className="pf-tab-count">{summary[value]}</span>}</button>)}
      </div>
    </div>
    {list.error ? <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
      <p>تعذّر تحميل سجل الإشعارات. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></p></div>
      : <div className="pf-table-card" aria-busy={list.pending}>
        <div className="pf-table-scroll">
          <table className="pf-table"><thead><tr>
            <th>الإشعار</th><th>المستلم</th><th>القناة</th><th>مرتبط بـ</th><th>المحاولات</th><th>الوقت</th><th>الحالة</th>
          </tr></thead><tbody>
            {!page && list.pending && <tr><td colSpan={7} className="pf-table-empty">جاري تحميل السجل…</td></tr>}
            {!list.pending && page?.data.length === 0 && <tr><td colSpan={7} className="pf-table-empty">مفيش إشعارات مطابقة للفلاتر دي.</td></tr>}
            {page?.data.map((row) => {
              const credentials = !row.requestId && row.recipientType === "PHARMACY";
              const view = statusView[row.status ?? "PENDING"];
              return <tr key={row.id} data-failed={row.status === "FAILED"}>
                <td><div className="pf-notification-type">
                  <span aria-hidden>{credentials ? <KeyRound size={16} /> : row.channel === "EMAIL" ? <Mail size={16} /> : <Bell size={16} />}</span>
                  <div><strong>{row.title}</strong><small>{row.body}</small></div>
                </div></td>
                <td>{row.recipientName ?? "حساب محذوف"}<small className="block text-muted-foreground">{row.recipientType === "PHARMACY" ? "صيدلية" : "مريض"}</small></td>
                <td>{row.channel === "EMAIL" ? "البريد" : "Push"}</td>
                <td>{row.requestId
                  ? <Link className="pf-link" href={`/admin/requests/${row.requestId}`} title={row.requestId}><bdi>{requestCode(row.requestId)}</bdi></Link>
                  : credentials ? "حساب جديد" : "—"}</td>
                <td>{row.attempts}</td>
                <td>{formatDateTime(row.sentAt ?? row.createdAt)}</td>
                <td><div className="grid gap-1 justify-items-start">
                  <StatusChip tone={view.tone}>{view.label}</StatusChip>
                  {row.status === "FAILED" && credentials && <Link className="pf-link inline-flex items-center gap-1 text-xs" href="/admin/pharmacies">
                    <Send size={12} />إعادة الإرسال من الصيدليات</Link>}
                </div></td>
              </tr>;
            })}
          </tbody></table>
        </div>
        <AccountPager noun="إشعار" count={page?.data.length ?? 0} next={page?.pageInfo.hasMore} previous={list.hasPrevious}
          onNext={list.next} onPrevious={list.previous} pending={list.pending} />
      </div>}
    <div className="pf-hint"><Info size={16} />
      <span>كل إشعار بيحمل رقم الطلب نفسه في Push والبريد، ومعاينته ما بتذكرش اسم الدواء. القنوات اللي بتفشل بتتعاد تلقائيًا لحد 3 محاولات.
        حالة &quot;اتفتح&quot; ومعاينة المستلم لسه محتاجة قرار (DEC-16).</span>
    </div>
  </div>;
}
