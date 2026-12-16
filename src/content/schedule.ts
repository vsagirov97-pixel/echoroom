import type { ScheduleSettings } from "@/domain/availability";

/**
 * DEFAULT schedule settings — technical defaults so the booking calendar works out of the box.
 * They are NOT the studio's real opening hours: the owner sets those in Admin → Schedule (stage 4),
 * which replaces this object with the `ScheduleSettings` row from the database.
 */
export const defaultSchedule: ScheduleSettings = {
  timezone: "Europe/Riga",
  weeklyHours: {
    mon: [{ start: "10:00", end: "20:00" }],
    tue: [{ start: "10:00", end: "20:00" }],
    wed: [{ start: "10:00", end: "20:00" }],
    thu: [{ start: "10:00", end: "20:00" }],
    fri: [{ start: "10:00", end: "20:00" }],
    sat: [{ start: "11:00", end: "18:00" }],
    sun: [],
  },
  slotStepMinutes: 60,
  bufferMinutes: 15,
  minNoticeHours: 24,
  maxAdvanceDays: 60,
  allowedDurations: [60, 120, 180],
  closedDates: [],
};
