"use client";

import { ArrowLeftRight } from "lucide-react";
import type { ScheduleDay } from "@/lib/api/types";

const week = [[6, "السبت"], [0, "الأحد"], [1, "الإثنين"], [2, "الثلاثاء"], [3, "الأربعاء"], [4, "الخميس"], [5, "الجمعة"]] as const;

export function weekSchedule(saved: ScheduleDay[] = []) {
  return week.map(([dayOfWeek]) => saved.find((day) => day.dayOfWeek === dayOfWeek) ?? {
    dayOfWeek, openingTime: null, closingTime: null, isClosed: true, closesNextDay: false,
  });
}

export function scheduleError(day: ScheduleDay) {
  if (day.isClosed) return undefined;
  if (!day.openingTime || !day.closingTime) return "حدّد وقت الفتح والقفل.";
  if (day.closesNextDay ? day.closingTime > day.openingTime : day.closingTime <= day.openingTime) {
    return "وقت القفل لازم يكون بعد وقت الفتح وفي حدود 24 ساعة.";
  }
}

export function ScheduleEditor({ days, onChange, showErrors }: {
  days: ScheduleDay[]; onChange: (days: ScheduleDay[]) => void; showErrors: boolean;
}) {
  function update(dayOfWeek: number, fields: Partial<ScheduleDay>) {
    onChange(days.map((day) => day.dayOfWeek === dayOfWeek ? { ...day, ...fields } : day));
  }

  return (
    <section className="pf-schedule" aria-label="مواعيد العمل">
      <div className="pf-schedule-heading">
        <div><h2>مواعيد العمل</h2><p className="pf-subtle">الصيدلية بتستقبل الطلبات خلال المواعيد دي.</p></div>
        <button type="button" className="pf-btn pf-btn-soft" onClick={() => {
          const saturday = days.find((day) => day.dayOfWeek === 6)!;
          onChange(days.map(({ dayOfWeek }) => ({ ...saturday, dayOfWeek })));
        }}><ArrowLeftRight size={15} />نسخ السبت للكل</button>
      </div>
      {week.map(([dayOfWeek, name]) => {
        const day = days.find((entry) => entry.dayOfWeek === dayOfWeek)!;
        const error = showErrors ? scheduleError(day) : undefined;
        return (
          <div className="pf-schedule-row" key={dayOfWeek}>
            <div className="pf-schedule-line">
              <span>{name}</span>
              <button type="button" role="switch" className="pf-switch" aria-checked={!day.isClosed}
                aria-label={"الصيدلية مفتوحة يوم " + name} onClick={() => update(dayOfWeek, {
                  isClosed: !day.isClosed, openingTime: day.openingTime ?? "09:00", closingTime: day.closingTime ?? "23:00",
                })}><span /></button>
              {day.isClosed ? <span className="pf-chip pf-chip-neutral">مقفولة طول اليوم</span> : (
                <div className="pf-time-fields">
                  <input type="time" dir="ltr" aria-label={"وقت الفتح يوم " + name} value={day.openingTime ?? ""}
                    onChange={(e) => update(dayOfWeek, { openingTime: e.target.value || null })} />
                  <span className="pf-subtle">إلى</span>
                  <input type="time" dir="ltr" aria-label={"وقت القفل يوم " + name} value={day.closingTime ?? ""}
                    aria-invalid={Boolean(error)} onChange={(e) => update(dayOfWeek, { closingTime: e.target.value || null })} />
                </div>
              )}
            </div>
            {!day.isClosed && (day.closesNextDay || (day.openingTime && day.closingTime && day.closingTime <= day.openingTime)) && (
              <label className="pf-check pf-overnight"><input type="checkbox" checked={day.closesNextDay ?? false}
                onChange={(e) => update(dayOfWeek, { closesNextDay: e.target.checked })} /> القفل في اليوم التالي</label>
            )}
            {error && <p className="pf-field-error">{error}</p>}
          </div>
        );
      })}
    </section>
  );
}
