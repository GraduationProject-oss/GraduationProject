import { describe, expect, it } from "vitest";
import { distanceMeters, isOpenAt, localClock, todayHours, type ScheduleRow } from "../src/modules/distribution/geo.js";

const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const week = (day: (dayOfWeek: number) => Partial<ScheduleRow>): ScheduleRow[] =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek, isClosed: false, openingTime: time("09:00"), closingTime: time("23:00"), closesNextDay: false, ...day(dayOfWeek),
  }));
// 2026-12-16 is a Wednesday (day 3). Cairo is UTC+2 in December.
const cairo = (localHHMM: string, date = "2026-12-16") => new Date(`${date}T${localHHMM}:00+02:00`);

describe("distance", () => {
  it("measures the seeded Sohag points in whole meters", () => {
    const request = { latitude: 26.5569, longitude: 31.6948 };
    expect(distanceMeters(request, request)).toBe(0);
    const nour = distanceMeters(request, { latitude: 26.5591, longitude: 31.6941 });
    expect(nour).toBeGreaterThan(200);
    expect(nour).toBeLessThan(300);
    expect(distanceMeters(request, { latitude: 26.7693, longitude: 31.5021 })).toBeGreaterThan(25_000);
  });
});

describe("opening hours in Africa/Cairo", () => {
  it("uses the local day and time", () => {
    expect(localClock(cairo("10:30"), "Africa/Cairo")).toEqual({ day: 3, minutes: 630 });
    expect(todayHours(week(() => ({})), cairo("10:30"), "Africa/Cairo")).toMatchObject({ dayOfWeek: 3, openingTime: "09:00" });
  });

  it("respects opening, closing and closed days", () => {
    const schedule = week((d) => ({ isClosed: d === 3, openingTime: d === 3 ? null : time("09:00"), closingTime: d === 3 ? null : time("23:00") }));
    expect(isOpenAt(schedule, cairo("12:00"), "Africa/Cairo")).toBe(false);
    expect(isOpenAt(schedule, cairo("12:00", "2026-12-17"), "Africa/Cairo")).toBe(true);
    expect(isOpenAt(schedule, cairo("08:59", "2026-12-17"), "Africa/Cairo")).toBe(false);
    expect(isOpenAt(schedule, cairo("23:00", "2026-12-17"), "Africa/Cairo")).toBe(false);
    expect(isOpenAt([], cairo("12:00"), "Africa/Cairo")).toBeNull();
  });

  it("carries an overnight shift into the next morning, including a 24-hour day", () => {
    const overnight = week((d) => d === 2 ? { closingTime: time("02:00"), closesNextDay: true } : { isClosed: true, openingTime: null, closingTime: null });
    expect(isOpenAt(overnight, cairo("01:30"), "Africa/Cairo")).toBe(true);
    expect(isOpenAt(overnight, cairo("02:00"), "Africa/Cairo")).toBe(false);
    const allDay = week(() => ({ openingTime: time("00:00"), closingTime: time("00:00"), closesNextDay: true }));
    expect(isOpenAt(allDay, cairo("03:15"), "Africa/Cairo")).toBe(true);
  });
});
