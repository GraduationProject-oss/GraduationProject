import Link from "next/link";
import { Brand } from "@/components/accounts/brand";

export default function NotFound() {
  return <main className="pf-auth-centered">
    <Brand />
    <section className="pf-auth-card pf-denied">
      <p className="pf-denied-code" dir="ltr">404 · NOT FOUND</p>
      <h1>الصفحة دي مش موجودة</h1>
      <p className="pf-subtle">ممكن الرابط يكون اتغيّر أو اتكتب غلط.</p>
      <div className="pf-actions-center"><Link className="pf-btn pf-btn-primary pf-btn-large" href="/">ارجع للوحة التحكم</Link></div>
    </section>
  </main>;
}
