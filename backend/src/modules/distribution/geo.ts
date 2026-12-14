/** Great-circle distance in whole meters (haversine, mean Earth radius). DEC-11 names the formula as open. */
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** A latitude/longitude box that contains every point within `meters` of the center, for an index-friendly prefilter. */
export function boundingBox(center: { latitude: number; longitude: number }, meters: number) {
  const dLat = meters / 111_320;
  const dLng = meters / (111_320 * Math.max(Math.cos(center.latitude * Math.PI / 180), 0.01));
  return {
    latitude: { gte: center.latitude - dLat, lte: center.latitude + dLat },
    longitude: { gte: center.longitude - dLng, lte: center.longitude + dLng },
  };
}

export interface ScheduleRow {
  dayOfWeek: number;
  isClosed: boolean;
  openingTime: Date | null;
  closingTime: Date | null;
  closesNextDay: boolean;
}

const minutesOf = (time: Date | null) => time ? time.getUTCHours() * 60 + time.getUTCMinutes() : null;

/** Day of week (0 Sunday) and minutes since midnight in the pharmacy's local timezone. */
export function localClock(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday"));
  return { day, minutes: Number(part("hour")) * 60 + Number(part("minute")) };
}

/**
 * Whether a pharmacy is open at `now`. Opening hours are local times (DEC-01). An overnight shift
 * (`closesNextDay`) continues into the next morning; equal times on an overnight shift mean 24 hours.
 */
export function isOpenAt(schedule: ScheduleRow[], now: Date, timeZone: string) {
  if (schedule.length === 0) return null;
  const { day, minutes } = localClock(now, timeZone);
  const today = schedule.find((row) => row.dayOfWeek === day);
  const yesterday = schedule.find((row) => row.dayOfWeek === (day + 6) % 7);
  if (yesterday && !yesterday.isClosed && yesterday.closesNextDay) {
    const close = minutesOf(yesterday.closingTime);
    if (close !== null && minutes < close) return true;
  }
  if (!today || today.isClosed) return false;
  const open = minutesOf(today.openingTime);
  const close = minutesOf(today.closingTime);
  if (open === null || close === null) return false;
  return today.closesNextDay ? minutes >= open : minutes >= open && minutes < close;
}

/** The schedule entry for the pharmacy's current local day, in the contract's `ScheduleDay` shape. */
export function todayHours(schedule: ScheduleRow[], now: Date, timeZone: string) {
  const { day } = localClock(now, timeZone);
  const row = schedule.find((entry) => entry.dayOfWeek === day);
  if (!row) return null;
  return {
    dayOfWeek: row.dayOfWeek, isClosed: row.isClosed, closesNextDay: row.closesNextDay,
    openingTime: row.openingTime?.toISOString().slice(11, 16) ?? null,
    closingTime: row.closingTime?.toISOString().slice(11, 16) ?? null,
  };
}
