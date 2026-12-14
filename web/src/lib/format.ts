/** Timestamps arrive in UTC (contract) and are shown in Africa/Cairo (erd.md field conventions). */
const dateTime = new Intl.DateTimeFormat("ar-EG", {
  timeZone: "Africa/Cairo",
  dateStyle: "medium",
  timeStyle: "short",
});

export const formatDateTime = (iso?: string | null) => (iso ? dateTime.format(new Date(iso)) : "—");

const offsetFormat = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", timeZoneName: "longOffset" });

/**
 * The UTC instant of midnight in Cairo for a `YYYY-MM-DD` date, plus `addDays`. Cairo's offset
 * changes with daylight saving time, so it is read for that day instead of assumed.
 */
export function cairoDayStart(date: string, addDays = 0) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d + addDays, 0, 0));
  const name = offsetFormat.formatToParts(guess).find((p) => p.type === "timeZoneName")?.value ?? "GMT+02:00";
  const [, sign, hh, mm] = name.match(/GMT([+-])(\d{2}):?(\d{2})?/) ?? ["", "+", "02", "00"];
  const offset = (sign === "-" ? -1 : 1) * (Number(hh) * 60 + Number(mm ?? 0));
  return new Date(guess.getTime() - offset * 60_000).toISOString();
}

export function formatDistance(meters?: number | null) {
  if (meters == null) return "—";
  return meters < 1000 ? `${meters} م` : `${(meters / 1000).toFixed(1)} كم`;
}
