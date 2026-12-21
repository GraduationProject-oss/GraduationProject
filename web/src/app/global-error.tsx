"use client";

import ErrorPage from "./error";
import "./globals.css";
import "./accounts.css";

/** Replaces the root layout when the layout itself fails, so it renders its own document. */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return <html lang="ar" dir="rtl"><body><title>حصلت مشكلة · Pharma Finder</title><ErrorPage {...props} /></body></html>;
}
