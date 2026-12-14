"use client";

import { Bell, BellOff, CheckCircle2, FileText, Inbox, Pill, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { StatusBadge } from "@/components/requests/status-badge";
import { durationLabel, FullId, Kv, requestCode } from "@/components/requests/request-fields";
import { api, ApiClientError } from "@/lib/api";
import type { InboxItem, InboxItemDetail, InboxQuery, Page } from "@/lib/api/types";
import { formatDateTime, formatDistance } from "@/lib/format";
import { enablePush, pushState, registerPush, type PushState } from "@/lib/push";

const REFRESH_MS = 30_000;
const filters = [
  { key: "waiting", label: "لسه ما ردّيتش", query: { responded: "false" } },
  { key: "responded", label: "ردّيت عليها", query: { responded: "true" } },
  { key: "all", label: "الكل", query: {} },
] as const satisfies readonly { key: string; label: string; query: InboxQuery }[];
type FilterKey = (typeof filters)[number]["key"];

const timeOnly = new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", timeStyle: "short" });
const open = (status?: string) => status === "PENDING" || status === "RESPONDED";
const subscribeNothing = () => () => undefined;

/**
 * The pharmacy inbox (WEB-05): requests distributed to this pharmacy, newest first, with the detail
 * of the selected one. `/pharmacy/inbox/{requestId}` is the target of Push and email links; the
 * dashboard shell verifies the session first and the API returns 404 unless this pharmacy received it.
 */
export default function PharmacyInboxPage() {
  const params = useParams<{ requestId?: string[] }>();
  const selected = params.requestId?.[0];
  const [filter, setFilter] = useState<FilterKey>(selected ? "all" : "waiting");
  const [items, setItems] = useState<InboxItem[]>();
  const [pageInfo, setPageInfo] = useState<Page<InboxItem>["pageInfo"]>();
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date>();
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const query = filters.find((f) => f.key === filter)!.query;

  useEffect(() => {
    let ignore = false;
    api.pharmacyInbox(query).then((page) => {
      if (ignore) return;
      setItems(page.data);
      setPageInfo(page.pageInfo);
      setError(false);
      setUpdatedAt(new Date());
    }).catch(() => { if (!ignore) setError(true); });
    return () => { ignore = true; };
  }, [query, tick]);

  // New requests appear without Push: refresh while the tab is visible, and as soon as it becomes visible.
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  async function loadMore() {
    if (!pageInfo?.nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await api.pharmacyInbox({ ...query, cursor: pageInfo.nextCursor });
      setItems((rows) => [...(rows ?? []), ...page.data]);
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
    <PushBanner onMessage={refresh} />
    <div className="pf-inbox">
      <section className="pf-inbox-list" aria-label="الطلبات الواردة">
        <div className="pf-inbox-list-head">
          <div><h2>الطلبات الواردة</h2>{updatedAt && <small>آخر تحديث {timeOnly.format(updatedAt)}</small>}</div>
          <div className="pf-account-tabs" aria-label="تصفية الطلبات">
            {filters.map((f) => <button key={f.key} type="button" aria-pressed={filter === f.key}
              onClick={() => { setItems(undefined); setFilter(f.key); }}>{f.label}</button>)}
          </div>
        </div>
        {error && <div role="alert" className="pf-note pf-note-error m-3"><TriangleAlert size={18} />
          <p>تعذّر تحميل الطلبات. <button className="pf-link" onClick={refresh}>إعادة المحاولة</button></p></div>}
        {!items && !error && <div className="pf-inbox-empty" role="status">جاري تحميل الطلبات…</div>}
        {items?.length === 0 && <div className="pf-inbox-empty">
          <Inbox className="mx-auto mb-2" size={26} />
          {filter === "waiting" ? "مفيش طلبات مستنية ردّك دلوقتي." : "مفيش طلبات هنا لسه."}
        </div>}
        {items?.map((item) => <Link key={item.requestId} href={`/pharmacy/inbox/${item.requestId}`} className="pf-inbox-item"
          aria-current={item.requestId === selected ? "true" : undefined}>
          <span className="pf-inbox-tile" data-tone={item.myResponse ? "good" : open(item.status) ? undefined : "muted"}>
            {item.myResponse ? <CheckCircle2 size={18} /> : item.hasImage ? <FileText size={18} /> : <Pill size={18} />}
          </span>
          <div>
            <strong dir="auto">{item.drugName}</strong>
            <small>{requestCode(item.requestId)} · {formatDistance(item.distanceMeters)}{item.hasImage ? " · روشتة" : ""}</small>
          </div>
          <div><StatusBadge status={item.status} /><small>{formatDateTime(item.createdAt)}</small></div>
        </Link>)}
        {pageInfo?.hasMore && <button type="button" className="pf-inbox-more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "جاري التحميل…" : "عرض طلبات أقدم"}</button>}
      </section>
      <section className="pf-panel" aria-live="polite">
        {selected ? <InboxDetail requestId={selected} tick={tick} />
          : <div className="pf-inbox-empty border-0"><Inbox className="mx-auto mb-2" size={28} />اختار طلب من القائمة عشان تشوف تفاصيله.</div>}
      </section>
    </div>
  </div>;
}

function InboxDetail({ requestId, tick }: { requestId: string; tick: number }) {
  const [state, setState] = useState<{ id: string; item?: InboxItemDetail; missing?: boolean; error?: boolean }>();

  useEffect(() => {
    let ignore = false;
    api.inboxItem(requestId).then((item) => { if (!ignore) setState({ id: requestId, item }); })
      .catch((err: unknown) => {
        if (!ignore) setState({ id: requestId, ...(err instanceof ApiClientError && err.status === 404 ? { missing: true } : { error: true }) });
      });
    return () => { ignore = true; };
  }, [requestId, tick]);

  if (state?.id !== requestId) return <p className="pf-subtle" role="status">جاري تحميل الطلب…</p>;
  if (state.missing) return <div className="pf-note pf-note-warning"><TriangleAlert size={18} />
    <p>الطلب ده مش متاح لصيدليتك. ممكن يكون الرابط غلط أو الطلب ما اتوزّعش عليكم.</p></div>;
  if (state.error || !state.item) return <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} /><p>تعذّر تحميل تفاصيل الطلب.</p></div>;

  const item = state.item;
  const mine = item.myResponse;
  return <article className="pf-request-detail">
    <header className="pf-request-heading">
      <div>
        <span className="pf-request-code">{requestCode(item.requestId)}</span>
        <h2 dir="auto">{item.drugName}</h2>
        <FullId id={item.requestId!} />
      </div>
      <StatusBadge status={item.status} />
    </header>
    <div className="pf-kv-grid">
      <Kv label="الدواء المطلوب"><bdi>{item.drugName}</bdi></Kv>
      {item.originalDrugName && <Kv label="الاسم زي ما المريض كتبه"><bdi>{item.originalDrugName}</bdi></Kv>}
      <Kv label="طريقة الطلب">{item.hasImage ? "صورة روشتة" : "اسم الدواء"}</Kv>
      <Kv label="المسافة من الصيدلية">{formatDistance(item.distanceMeters)}</Kv>
      <Kv label="وقت الطلب">{formatDateTime(item.createdAt)}</Kv>
      {mine && <Kv label="ردود صيدليات تانية">{item.otherResponseCount ?? 0}</Kv>}
    </div>
    {item.hasImage && <div className="pf-request-image">
      <h3>صورة الروشتة</h3>
      {item.imageUrl
        // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived URL that Next's image optimizer must not cache
        ? <img src={item.imageUrl} alt="صورة الروشتة اللي رفعها المريض" referrerPolicy="no-referrer" />
        : <p className="pf-subtle text-sm">الصورة محفوظة بس مش متاحة للعرض في البيئة دي.</p>}
    </div>}
    <p className="pf-subtle flex items-center gap-2 text-xs"><ShieldCheck size={15} />بيانات المريض وموقعه بالظبط مش بتظهر للصيدلية.</p>
    <section className="pf-request-section">
      <h3>ردّك على الطلب</h3>
      {mine ? <div className="pf-kv-grid">
        <Kv label="مدة الحجز">{durationLabel(mine.reservationMinutes)}</Kv>
        <Kv label="وقت الرد">{formatDateTime(mine.respondedAt)}</Kv>
        <Kv label={mine.status === "ACTIVE" ? "العرض ساري لحد" : "انتهى العرض في"}>{formatDateTime(mine.expiresAt)}</Kv>
        <Kv label="حالة العرض">{mine.status === "SELECTED" ? "المريض اختار صيدليتك" : mine.status === "ACTIVE" ? "ساري" : "انتهى"}</Kv>
      </div> : open(item.status) ? <>
        <p className="text-sm">لو الدواء متوفر عندك هتقدر تحجزه للمريض لمدة من دول:</p>
        <div className="pf-durations">{item.allowedDurations?.map((m) => <span key={m} className="pf-chip pf-chip-neutral">{durationLabel(m)}</span>)}</div>
        <div className="pf-note"><TriangleAlert size={16} /><p>إرسال الرد هيتفعّل مع خطوة الردود والحجز (WEB-07). الطلب محفوظ هنا لحد ما تقدر ترد عليه.</p></div>
      </> : <p className="pf-subtle text-sm">الطلب ده اتقفل ومش محتاج رد.</p>}
    </section>
  </article>;
}

function PushBanner({ onMessage }: { onMessage: () => void }) {
  // The server renders no banner; the browser's permission is read after hydration.
  const detected = useSyncExternalStore(subscribeNothing, pushState, () => "unavailable" as const);
  const [chosen, setChosen] = useState<PushState>();
  const [busy, setBusy] = useState(false);
  const state = chosen ?? detected;

  useEffect(() => {
    // Renew the token on every visit so a rotated FCM token replaces the stored one.
    if (detected === "granted") registerPush(onMessage).catch(() => undefined);
  }, [detected, onMessage]);

  if (state === "unavailable" || state === "granted") return null;
  return <div className="pf-note pf-note-warning items-center" role="status">
    {state === "denied" ? <BellOff size={18} /> : <Bell size={18} />}
    <p className="flex-1"><b>إشعارات المتصفح {state === "denied" ? "مقفولة" : "مش متفعّلة"}.</b> الطلبات الجديدة هتفضل تظهر هنا أول بأول،
      بس مش هيوصلك تنبيه لو الصفحة مقفولة{state === "denied" ? ". تقدر تسمح بيها من إعدادات المتصفح." : "."}</p>
    {state === "default" && <button type="button" className="pf-btn pf-btn-outline" disabled={busy} onClick={async () => {
      setBusy(true);
      setChosen(await enablePush(onMessage).catch(() => "default" as const));
      setBusy(false);
    }}>تفعيل الإشعارات</button>}
  </div>;
}
