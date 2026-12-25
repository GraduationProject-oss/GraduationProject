import { InboxLoading, DetailLoading } from "@/components/ui/loading";

// The request id is read from the URL at request time; this boundary lets the dashboard shell prerender around it.
export default function Loading() {
  return <div className="pf-inbox">
    <div className="pf-inbox-list"><InboxLoading /></div>
    <div className="pf-panel"><DetailLoading /></div>
  </div>;
}
