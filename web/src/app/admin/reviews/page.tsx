"use client";

import { ReviewsLoading } from "@/components/ui/loading";

import { ArrowLeft, CalendarDays, FileText, Info, Star, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AccountPager, useAccountList } from "@/components/accounts/account-list";
import { Field } from "@/components/accounts/fields";
import { requestCode } from "@/components/requests/request-fields";
import { api } from "@/lib/api";
import type { AdminPharmacyRow, Review, ReviewPage, ReviewQuery } from "@/lib/api/types";
import { cairoDayStart, formatDateTime } from "@/lib/format";

const tabs: { label: string; filter: Pick<ReviewQuery, "maxRating" | "hasComment">; count?: (s: ReviewPage["summary"]) => number }[] = [
  { label: "الكل", filter: {}, count: (s) => s.reviewCount },
  { label: "بتعليق", filter: { hasComment: "true" }, count: (s) => s.commentCount },
  { label: "منخفضة (1–2)", filter: { maxRating: "2" }, count: (s) => s.distribution["1"] + s.distribution["2"] },
];

function Stars({ value, size = 15 }: { value: number; size?: number }) {
  return <span className="pf-stars" role="img" aria-label={value + " من 5 نجوم"}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill="currentColor" data-off={n > value} />)}
  </span>;
}

function ReviewCard({ review }: { review: Review }) {
  const low = (review.rating ?? 0) <= 2;
  return <article className="pf-review" data-low={low}>
    <header>
      <div className="flex gap-3 items-start">
        <span className="pf-table-avatar" aria-hidden>{review.patientName?.slice(0, 2)}</span>
        <div>
          <strong className="inline-flex items-center gap-1.5">{review.patientName ?? "مريض"}<ArrowLeft size={14} className="text-muted-foreground" />{review.pharmacyName}</strong>
          <small><bdi>{requestCode(review.requestId)}</bdi> · <bdi>{review.drugName}</bdi> · {formatDateTime(review.createdAt)}</small>
        </div>
      </div>
      <Stars value={review.rating ?? 0} />
    </header>
    {review.comment ? <p dir="auto">{review.comment}</p> : <span className="pf-review-empty">بدون تعليق</span>}
    <footer>
      <Link className="pf-link inline-flex items-center gap-1" href={`/admin/requests/${review.requestId}`}><FileText size={14} />عرض الطلب</Link>
      {low && <span className="pf-chip pf-chip-bad">تقييم منخفض — يحتاج متابعة</span>}
    </footer>
  </article>;
}

/** The admin Reviews page (WEB-09, screens/03-web-admin/06): every review with its scope summary. */
export default function AdminReviewsPage() {
  const list = useAccountList<Review, ReviewQuery>(api.adminReviews);
  const [pharmacies, setPharmacies] = useState<AdminPharmacyRow[]>([]);
  const page = list.page as ReviewPage | undefined;
  const summary = page?.summary;

  useEffect(() => {
    api.pharmacies({ limit: "100" }).then((result) => setPharmacies(result.data)).catch(() => setPharmacies([]));
  }, []);

  function dates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = String(form.get("from") || "");
    const to = String(form.get("to") || "");
    list.filter({ from: from ? cairoDayStart(from) : undefined, to: to ? cairoDayStart(to, 1) : undefined });
  }

  const active = (filter: (typeof tabs)[number]["filter"]) =>
    list.query.maxRating === filter.maxRating && list.query.hasComment === filter.hasComment;
  const max = summary ? Math.max(1, ...Object.values(summary.distribution)) : 1;

  return <div className="pf-admin-split">
    <div className="pf-accounts-page">
      <div className="pf-admin-toolbar">
        <form onSubmit={dates} aria-label="فترة التقييمات">
          <Field name="from" label="من يوم" icon={CalendarDays} type="date" />
          <Field name="to" label="لحد يوم" icon={CalendarDays} type="date" />
          <button className="pf-btn pf-btn-outline" type="submit">تطبيق</button>
        </form>
        <div className="pf-field">
          <label htmlFor="review-pharmacy">الصيدلية</label>
          <select id="review-pharmacy" className="pf-select" value={list.query.pharmacyId ?? ""}
            onChange={(event) => list.filter({ pharmacyId: event.target.value || undefined })}>
            <option value="">كل الصيدليات</option>
            {pharmacies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      <div className="pf-account-tabs flex-wrap" aria-label="تصفية التقييمات">
        {tabs.map((tab) => <button type="button" key={tab.label} aria-pressed={active(tab.filter)}
          onClick={() => list.filter({ maxRating: undefined, hasComment: undefined, ...tab.filter })}>
          {tab.label}{summary && tab.count && <span className="pf-tab-count">{tab.count(summary)}</span>}
        </button>)}
      </div>
      {list.error ? <div role="alert" className="pf-note pf-note-error"><TriangleAlert size={18} />
        <p>تعذّر تحميل التقييمات. <button className="pf-link" onClick={() => list.reload()}>إعادة المحاولة</button></p></div>
        : <div className="pf-review-list" aria-busy={list.pending}>
          {!page && list.pending && <ReviewsLoading />}
          {!list.pending && page?.data.length === 0 && <div className="pf-panel pf-table-empty">مفيش تقييمات مطابقة للفلاتر دي.</div>}
          {page?.data.map((review) => <ReviewCard key={review.id} review={review} />)}
          {page && <div className="pf-table-card"><AccountPager noun="تقييم" count={page.data.length} next={page.pageInfo.hasMore}
            previous={list.hasPrevious} onNext={list.next} onPrevious={list.previous} pending={list.pending} /></div>}
        </div>}
    </div>
    <aside className="pf-admin-aside">
      <section className="pf-panel" aria-label="ملخص التقييمات">
        <h2>ملخص التقييمات</h2>
        {summary && summary.averageRating !== null ? <div className="pf-rating-summary">
          <div className="pf-rating-big">
            <strong>{summary.averageRating.toLocaleString("ar-EG")}</strong>
            <Stars value={Math.round(summary.averageRating)} size={13} />
            <small>من {summary.reviewCount.toLocaleString("ar-EG")} تقييم</small>
          </div>
          <div className="pf-bars">
            {(["5", "4", "3", "2", "1"] as const).map((star) => <div className="pf-bar" key={star}>
              <span>{star}</span><span><i style={{ width: (summary.distribution[star] / max) * 100 + "%" }} /></span>
              <span>{Math.round((summary.distribution[star] / summary.reviewCount) * 100)}%</span>
            </div>)}
          </div>
        </div> : <p className="pf-subtle">{summary ? "مفيش بيانات للفترة دي." : "جاري التحميل…"}</p>}
        {summary && <div className="pf-aside-row"><span>تقييمات بتعليق</span><strong>{summary.commentCount}</strong></div>}
      </section>
      <div className="pf-hint"><Info size={16} />
        <span>إخفاء التعليقات وحذفها لسه مش في العقد (DEC-16)، فالصفحة دي للعرض والمتابعة بس. الأعلى تقييمًا هيظهر في صفحة التحليلات (WEB-10).</span>
      </div>
    </aside>
  </div>;
}
