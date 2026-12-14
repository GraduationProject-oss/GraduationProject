// The request id is read from the URL at request time; this boundary lets the dashboard shell prerender around it.
export default function Loading() {
  return <p className="pf-subtle" role="status">جاري التحميل…</p>;
}
