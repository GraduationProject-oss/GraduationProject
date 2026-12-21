"use client";

import { Bell, CheckCheck, ChevronLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { requestCode } from "@/components/requests/request-fields";
import { api, type Notices } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

export default function NotificationsPage() {
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState<Notices>();
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick(n => n + 1);

  useEffect(() => {
    if (busy) return;
    let ignore = false;
    api.notices(unread).then(result => {
      if (!ignore) { setPage(result); setError(""); }
    }).catch(() => { if (!ignore) setError("تعذّر تحميل الإشعارات"); });
    return () => { ignore = true; };
  }, [unread, tick, busy]);

  const [paging, setPaging] = useState(false);
  async function more() {
    if (!page?.pageInfo.nextCursor) return;
    setPaging(true);
    try {
      const next = await api.notices(unread, page.pageInfo.nextCursor);
      setPage({ ...next, data: [...page.data, ...next.data] });
      setError("");
    } catch { setError("تعذّر تحميل إشعارات أقدم"); }
    finally { setPaging(false); }
  }

  async function markRead() {
    setSaveError(false);
    setBusy(true);
    try { await api.readAll(); }
    catch { setSaveError(true); }
    finally { setBusy(false); }
  }

  return <section className="grid gap-4" aria-label="إشعارات الطلبات">
    <DashboardActions>
      <button className="pf-btn pf-btn-outline" disabled={busy || paging} onClick={refresh}><RefreshCw size={16}/>تحديث</button>
    </DashboardActions>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="pf-account-tabs">
        {[false, true].map(value => <button key={String(value)} disabled={busy || paging}
          aria-pressed={unread === value} onClick={() => {
            if (unread !== value) { setPage(undefined); setUnread(value); }
          }}>{value ? "غير مقروءة" + (page ? " (" + page.unreadCount + ")" : "") : "الكل"}</button>)}
      </div>
      <button className="pf-btn pf-btn-outline" onClick={markRead} disabled={busy || paging || !page?.unreadCount}>
        <CheckCheck size={17}/>تحديد الكل كمقروء
      </button>
    </div>
    {saveError && <p role="alert" className="pf-note pf-note-error">تعذّر حفظ حالة القراءة. حاول مرة تانية.</p>}
    {error && <div role="alert" className="pf-note pf-note-error">{error} <button className="pf-link" onClick={refresh}>إعادة المحاولة</button></div>}
    <div className="pf-table-card divide-y">
      {!page && !error && <p role="status" className="p-6">جاري تحميل الإشعارات…</p>}
      {page?.data.length === 0 && <div className="grid justify-items-center gap-3 py-12 text-muted-foreground">
        <Bell size={30}/>{unread ? "قرأت كل الإشعارات" : "هتلاقي هنا إشعار لكل طلب يوصلك"}
      </div>}
      {page?.data.map(n => <Link key={n.id} href={"/pharmacy/inbox/" + n.requestId}
        className={"flex items-center gap-3 p-4 hover:bg-muted focus-visible:outline-offset-[-3px] " + (n.isRead ? "" : "bg-teal-500/5")}>
        <span className={"rounded-full p-3 " + (n.isRead ? "bg-muted text-muted-foreground" : "bg-teal-700 text-white")}><Bell size={18}/></span>
        <span className="grid flex-1 gap-1">
          <span className="flex flex-wrap items-center gap-2"><strong>طلب دواء {requestCode(n.requestId)}</strong>
            {!n.isRead && <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs text-teal-900">جديد</span>}
          </span>
          <time className="text-sm text-slate-600" dateTime={n.createdAt}>{formatDateTime(n.createdAt)}</time>
        </span>
        <ChevronLeft size={18}/>
      </Link>)}
      {page?.pageInfo.hasMore && <button className="pf-inbox-more" disabled={busy || paging} onClick={more}>عرض إشعارات أقدم</button>}
    </div>
  </section>;
}
