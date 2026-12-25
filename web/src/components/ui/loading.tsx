import { Skeleton } from "./skeleton";

export function TableLoading({ columns }: { columns: number }) {
  return Array.from({ length: 5 }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: columns }, (_, col) => (
        <td key={col}>
          {!row && !col && <span role="status" className="sr-only">جاري تحميل البيانات…</span>}
          <Skeleton className={col === columns - 1 ? "h-6 w-16 rounded-full" : "my-2 h-4 w-4/5 min-w-10"} />
        </td>
      ))}
    </tr>
  ));
}

export function InboxLoading() {
  return <div role="status" aria-label="جاري تحميل الطلبات">
    {[0, 1, 2, 3, 4].map(i => (
      <div key={i} className="flex items-center gap-3 border-t px-4 py-3.5">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="grid flex-1 gap-2">
          <Skeleton className={i % 2 ? "h-4 w-1/2" : "h-4 w-3/4"} />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
    ))}
  </div>;
}

export function DetailLoading({ image = false }: { image?: boolean }) {
  return <div className="pf-request-detail" role="status" aria-label="جاري تحميل الطلب">
    <Skeleton className="h-4 w-24" />
    <Skeleton className="h-6 w-1/2" />
    <div className="pf-kv-grid">
      {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
    </div>
    {image && <Skeleton className="h-48 rounded-xl" />}
    <Skeleton className="h-4 w-2/3" />
    <Skeleton className="h-10 w-3/4 rounded-full" />
  </div>;
}

export function FormLoading() {
  return <div className="pf-panel grid gap-5" role="status" aria-label="جاري تحميل البيانات">
    <Skeleton className="h-6 w-44" />
    <div className="grid gap-5 sm:grid-cols-2">
      {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="grid gap-2">
        <Skeleton className="h-4 w-24" /><Skeleton className="h-12 rounded-xl" />
      </div>)}
    </div>
  </div>;
}

export function ReviewsLoading() {
  return <div className="grid gap-3" role="status" aria-label="جاري تحميل التقييمات">
    {[0, 1, 2].map(i => <div key={i} className="pf-panel grid gap-3">
      <Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-3/4" />
    </div>)}
  </div>;
}

export function AnalyticsLoading() {
  return <div role="status" aria-label="جاري تحميل المؤشرات" className="grid gap-5">
    <div className="pf-stats">
      {[0, 1, 2, 3].map(i => <div key={i} className="pf-panel grid gap-3">
        <Skeleton className="h-4 w-2/3" /><Skeleton className="h-8 w-1/3" /><Skeleton className="h-3 w-4/5" />
      </div>)}
    </div>
    <div className="pf-dash-grid">
      {[0, 1].map(i => <div key={i} className="pf-panel grid gap-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-1/3" />
      </div>)}
    </div>
  </div>;
}
