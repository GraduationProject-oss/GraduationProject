"use client";

import { DetailLoading, InboxLoading } from "@/components/ui/loading";
import { Bell, BellOff, Check, CheckCircle2, FileText, Inbox, Info, Pill, RefreshCw, Send, ShieldCheck, TriangleAlert, Undo2, UserCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { DashboardActions } from "@/components/layout/dashboard-shell";
import { StatusBadge } from "@/components/requests/status-badge";
import { durationLabel, FullId, Kv, requestCode } from "@/components/requests/request-fields";
import { isLive, offerStatus, remaining, ResponseChip, useNow } from "@/components/requests/response-status";
import { api, ApiClientError, errorText } from "@/lib/api";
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
        {!items && !error && <InboxLoading />}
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
            <small className="pf-inbox-meta">
              <bdi>{requestCode(item.requestId)}</bdi>
              <span>{formatDistance(item.distanceMeters)}</span>
              {item.hasImage && <span className="pf-request-code">روشتة</span>}
            </small>
          </div>
          <div>
            {!open(item.status) ? <StatusBadge status={item.status} />
              : item.myResponse && item.myResponse.status !== "ACTIVE"
                ? <ResponseChip response={item.myResponse} requestStatus={item.status} />
                : <span className="pf-reply-state" data-replied={item.myResponse ? "yes" : "no"}>
                    {item.myResponse ? "تم الرد" : "بانتظار ردّك"}
                  </span>}
            <small>{formatDateTime(item.createdAt)}</small>
          </div>
        </Link>)}
        {pageInfo?.hasMore && <button type="button" className="pf-inbox-more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "جاري التحميل…" : "عرض طلبات أقدم"}</button>}
      </section>
      <section className="pf-panel" aria-live="polite">
        {selected ? <InboxDetail requestId={selected} tick={tick} hasImage={!!items?.find(item => item.requestId === selected)?.hasImage} onChanged={refresh} />
          : <div className="pf-inbox-empty border-0"><Inbox className="mx-auto mb-2" size={28} />اختار طلب من القائمة عشان تشوف تفاصيله.</div>}
      </section>
    </div>
  </div>;
}

// Keep motion local to the changed element. Polling and clock ticks keep the same key.
function useInboxMotion<T extends HTMLElement>(value: string | number | undefined) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || value === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let revert: (() => void) | undefined;
    const start = performance.now();
    void import("gsap").then(({ gsap }) => {
      // Skip a late entrance if the animation chunk was slow to arrive.
      if (cancelled || performance.now() - start > 120) return;
      const motion = gsap.matchMedia();
      motion.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(element, {
          ...(typeof value === "number" ? { scale: 0.96, duration: 0.15 } : { y: 4, opacity: 0.75, duration: 0.2 }),
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      });
      revert = () => motion.revert();
    }).catch(() => { /* The controls remain usable if the optional chunk fails to load. */ });
    return () => { cancelled = true; revert?.(); };
  }, [value]);
  return ref;
}

function InboxDetail({ requestId, tick, hasImage, onChanged }: { requestId: string; tick: number; hasImage?: boolean; onChanged: () => void }) {
  const [state, setState] = useState<{ id: string; item?: InboxItemDetail; missing?: boolean; error?: boolean }>();
  const heading = useInboxMotion<HTMLElement>(state?.id === requestId && state.item ? requestId : undefined);

  useEffect(() => {
    let ignore = false;
    api.inboxItem(requestId).then((item) => { if (!ignore) setState({ id: requestId, item }); })
      .catch((err: unknown) => {
        if (!ignore) setState({ id: requestId, ...(err instanceof ApiClientError && err.status === 404 ? { missing: true } : { error: true }) });
      });
    return () => { ignore = true; };
  }, [requestId, tick]);

  if (state?.id !== requestId) return <DetailLoading image={hasImage} />;
  if (state.missing) return <div className="pf-note pf-note-warning"><TriangleAlert size={18} />
    <p>الطلب ده مش متاح لصيدليتك. ممكن يكون الرابط غلط أو الطلب ما اتوزّعش عليكم.</p></div>;
  if (state.error || !state.item) return <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} /><p>تعذّر تحميل تفاصيل الطلب.</p></div>;

  const item = state.item;
  const mine = item.myResponse;
  return <article className="pf-request-detail">
    <header ref={heading} className="pf-request-heading">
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
      {mine ? <MyOffer item={item} onChanged={onChanged} />
        : open(item.status) ? <RespondForm item={item} onChanged={onChanged} />
        : <p className="pf-subtle text-sm">الطلب ده اتقفل ومش محتاج رد.</p>}
    </section>
  </article>;
}

const closedText: Record<string, string> = {
  RESERVED: "المريض اختار صيدلية تانية.", COMPLETED: "الطلب اكتمل.", CANCELLED: "المريض ألغى الطلب.", EXPIRED: "الطلب انتهى.",
};

/**
 * WEB-07: one availability response with a reservation duration. The button stays disabled while
 * the call is in flight and the same Idempotency-Key is reused until it succeeds, so repeated clicks
 * record one offer. A request that closed while the page was open is reloaded instead of retried.
 */
function RespondForm({ item, onChanged }: { item: InboxItemDetail; onChanged: () => void }) {
  const durations = item.allowedDurations?.length ? item.allowedDurations : [30, 60, 120, 240, 1440];
  const now = useNow(10_000);
  const [minutes, setMinutes] = useState<number>();
  const selectedDuration = useInboxMotion<HTMLButtonElement>(minutes);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const key = useRef<string>(undefined);

  async function submit() {
    if (!minutes || busy) return;
    key.current ??= crypto.randomUUID();
    setBusy(true);
    setProblem(undefined);
    try {
      await api.respond(item.requestId!, minutes, key.current);
      key.current = undefined;
      toast.success(`اتبعت ردّك على ${requestCode(item.requestId)} · محجوز ${durationLabel(minutes)}`);
      onChanged();
    } catch (err) {
      const code = err instanceof ApiClientError ? err.code : undefined;
      if (code === "REQUEST_CLOSED" || code === "DUPLICATE_RESPONSE") {
        toast.info(code === "REQUEST_CLOSED" ? "الطلب اتقفل قبل ما الرد يوصل، حدّثنا الصفحة." : "ردّك على الطلب ده متسجّل بالفعل.");
        key.current = undefined;
        onChanged();
      } else if (code === "NOT_ELIGIBLE") {
        setProblem("الطلب ده ما اتوزّعش على صيدليتك، فمينفعش ترد عليه.");
      } else {
        setProblem(errorText(err, "تعذّر إرسال الرد. حاول تاني."));
      }
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid gap-3">
    <p className="text-sm">لو الدواء متوفر عندك اختار هتحجزه للمريض قد إيه:</p>
    <div className="pf-durations" role="radiogroup" aria-label="مدة الحجز">
      {durations.map((m) => <button key={m} type="button" role="radio" aria-checked={minutes === m} className="pf-duration"
        ref={minutes === m ? selectedDuration : undefined}
        onClick={() => { setMinutes(m); key.current = undefined; }} disabled={busy}>
        {minutes === m && <Check size={15} aria-hidden />}{durationLabel(m)}
      </button>)}
    </div>
    {problem && <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={16} /><p>{problem}</p></div>}
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="pf-btn pf-btn-teal" disabled={!minutes || busy} onClick={submit}>
        <Send size={16} />{busy ? "جاري الإرسال…" : "متوفر، ابعت الرد"}</button>
      <small className="pf-subtle">
        {minutes && now ? <>لو بعت دلوقتي، العرض هينتهي تقريبًا <bdi className="pf-request-code">
          {formatDateTime(new Date(now + minutes * 60_000).toISOString())}
        </bdi>. </> : null}
        الوقت النهائي بيتحدد عند الإرسال بتوقيت الخادم.
      </small>
    </div>
  </div>;
}

/** The pharmacy's own offer with a live countdown, and withdrawal of an active, unselected offer (DEC-14). */
function MyOffer({ item, onChanged }: { item: InboxItemDetail; onChanged: () => void }) {
  const mine = item.myResponse!;
  const now = useNow();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = offerStatus(mine, now || undefined);
  const live = isLive(mine, item.status, now || undefined);
  const left = remaining(mine.expiresAt, now);
  const canWithdraw = live && status === "ACTIVE" && !mine.isSelected;
  const closedNote = status === "SELECTED" && item.status === "COMPLETED" ? "المريض استلم الدواء من صيدليتك."
    : status === "SELECTED" && item.status === "CANCELLED" ? "المريض ألغى الطلب بعد ما حجز عندك."
    : status === "SELECTED" && item.status === "EXPIRED" ? "الحجز انتهى من غير ما المريض يستلم."
    : status === "WITHDRAWN" ? "سحبت عرضك على الطلب ده."
    : closedText[item.status ?? ""];

  async function withdraw() {
    setBusy(true);
    try {
      await api.withdrawResponse(mine.id);
      toast.success("اتسحب عرضك والمريض مش هيشوفه تاني.");
    } catch (err) {
      toast.error(err instanceof ApiClientError && err.code === "INVALID_STATE"
        ? "العرض ده اتختار أو انتهى، فمينفعش يتسحب." : errorText(err, "تعذّر سحب العرض."));
    } finally {
      setBusy(false);
      setConfirming(false);
      onChanged();
    }
  }

  return <div className="grid gap-3">
    {status === "SELECTED" && item.status === "RESERVED" && <div className="pf-note pf-note-success"><UserCheck size={16} />
      <p><b>المريض اختار صيدليتك.</b> جهّز الدواء، الحجز ساري لحد {formatDateTime(mine.expiresAt)}.</p></div>}
    {!live && closedNote && <div className="pf-note"><Info size={16} /><p>{closedNote} مفيش حاجة مطلوبة منك.</p></div>}
    <div className="pf-kv-grid">
      <Kv label="مدة الحجز">{durationLabel(mine.reservationMinutes)}</Kv>
      <Kv label="وقت الرد">{formatDateTime(mine.respondedAt)}</Kv>
      {mine.withdrawnAt ? <Kv label="اتسحب في">{formatDateTime(mine.withdrawnAt)}</Kv>
        : <Kv label={live ? "ساري لحد" : "مدة العرض كانت لحد"}>{formatDateTime(mine.expiresAt)}</Kv>}
      <Kv label="حالة العرض"><ResponseChip response={mine} now={now} requestStatus={item.status} /></Kv>
      {live && left && <Kv label="المتبقي"><bdi>{left}</bdi></Kv>}
    </div>
    {canWithdraw && (confirming ? <div className="pf-note pf-note-warning items-center">
      <TriangleAlert size={16} /><p className="flex-1">سحب العرض نهائي ومش هتقدر ترد على الطلب ده تاني.</p>
      <button type="button" className="pf-btn pf-btn-danger" disabled={busy} onClick={withdraw}>{busy ? "جاري السحب…" : "اسحب العرض"}</button>
      <button type="button" className="pf-btn pf-btn-outline" disabled={busy} onClick={() => setConfirming(false)}>رجوع</button>
    </div> : <div><button type="button" className="pf-btn pf-btn-outline" onClick={() => setConfirming(true)}>
      <Undo2 size={16} />الدواء خلص؟ اسحب العرض</button></div>)}
  </div>;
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
