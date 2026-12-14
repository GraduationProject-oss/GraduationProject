"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/**
 * A short, stable label for a request (the design's REQ-XXXX), from the end of the UUID so sequential
 * sample IDs stay distinguishable (WEB-06). The full id stays one click away.
 */
export const requestCode = (id?: string) => "REQ-" + (id ?? "").replace(/-/g, "").slice(-6).toUpperCase();

export const durationLabel = (minutes?: number) => ({
  30: "30 دقيقة", 60: "ساعة", 120: "ساعتين", 240: "4 ساعات", 1440: "24 ساعة",
} as Record<number, string>)[minutes ?? 0] ?? `${minutes} دقيقة`;

export function FullId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return <span className="pf-full-id">
    <bdi>{id}</bdi>
    <button type="button" aria-label="نسخ رقم الطلب" title="نسخ رقم الطلب" onClick={async () => {
      await navigator.clipboard?.writeText(id).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }}>{copied ? <Check size={14} /> : <Copy size={14} />}</button>
  </span>;
}

export function Kv({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="pf-kv"><span>{label}</span><span>{children}</span></div>;
}
