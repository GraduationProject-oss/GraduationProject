"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="pf-auth-centered">
    <section className="pf-auth-card pf-denied" role="alert">
      <h1>حصلت مشكلة في الصفحة</h1>
      <p className="pf-subtle">جرّب تاني. لو المشكلة استمرت، كلّم إدارة Pharma Finder.</p>
      <div className="pf-actions-center">
        <button type="button" className="pf-btn pf-btn-primary pf-btn-large" onClick={() => retry()}>إعادة المحاولة</button>
        <button type="button" className="pf-btn pf-btn-outline pf-btn-large" onClick={() => location.reload()}>تحميل الصفحة من جديد</button>
      </div>
    </section>
  </main>;
}
