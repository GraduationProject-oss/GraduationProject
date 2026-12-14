"use client";

import { useEffect, useState } from "react";
import { StatusChip } from "@/components/accounts/fields";
import type { PharmacyResponse } from "@/lib/api/types";

type Tone = "good" | "warn" | "neutral" | "bad";
const labels: Record<PharmacyResponse["status"], [Tone, string]> = {
  ACTIVE: ["good", "ساري"], SELECTED: ["warn", "تم اختياره"], EXPIRED: ["neutral", "انتهى"], WITHDRAWN: ["bad", "اتسحب"],
};

/**
 * An offer's state on the server clock (WEB-07). The API already reports an offer past `expiresAt` as
 * EXPIRED; `now` lets an open page flip it at the deadline without waiting for the next refresh.
 */
export function offerStatus(response: Pick<PharmacyResponse, "status" | "expiresAt">, now = Date.now()): PharmacyResponse["status"] {
  return response.status === "ACTIVE" && new Date(response.expiresAt).getTime() <= now ? "EXPIRED" : response.status;
}

/**
 * Whether an offer is still in play for its pharmacy: ACTIVE on a RESPONDED request, or SELECTED on a
 * RESERVED one, before its deadline. An ACTIVE offer on a closed request is history, not an offer.
 */
export function isLive(response: Pick<PharmacyResponse, "status" | "expiresAt">, requestStatus?: string, now = Date.now()) {
  const status = offerStatus(response, now);
  return (status === "ACTIVE" && requestStatus === "RESPONDED") || (status === "SELECTED" && requestStatus === "RESERVED");
}

export function ResponseChip({ response, now, requestStatus }: {
  response: Pick<PharmacyResponse, "status" | "expiresAt">; now?: number; requestStatus?: string;
}) {
  const status = offerStatus(response, now || undefined);
  if (status === "ACTIVE" && requestStatus && requestStatus !== "RESPONDED") return <StatusChip tone="neutral">اتقفل</StatusChip>;
  const [tone, label] = labels[status];
  return <StatusChip tone={tone}>{label}</StatusChip>;
}

/**
 * A clock that ticks while the page is open, for countdowns to server deadlines. It reads the time
 * only after mounting, so prerendering never bakes a timestamp into the page; until then it is 0.
 */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, intervalMs);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [intervalMs]);
  return now;
}

/** Time left until `iso` as H:MM:SS, or null once it has passed. "—" before the clock has started. */
export function remaining(iso: string, now: number) {
  if (!now) return "—";
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
