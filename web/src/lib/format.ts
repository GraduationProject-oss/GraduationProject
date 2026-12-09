/** Timestamps arrive in UTC (contract) and are shown in Africa/Cairo (erd.md field conventions). */
const dateTime = new Intl.DateTimeFormat("ar-EG", {
  timeZone: "Africa/Cairo",
  dateStyle: "medium",
  timeStyle: "short",
});

export const formatDateTime = (iso?: string | null) => (iso ? dateTime.format(new Date(iso)) : "—");

export function formatDistance(meters?: number | null) {
  if (meters == null) return "—";
  return meters < 1000 ? `${meters} م` : `${(meters / 1000).toFixed(1)} كم`;
}
