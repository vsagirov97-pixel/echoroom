/**
 * Slot availability — pure functions, no framework or DB dependencies.
 * All instants are handled as UTC `Date`s; wall-clock times are interpreted in
 * the studio time zone (Europe/Riga), so DST transitions are handled correctly.
 * Used by the booking UI now and by the server-side booking service in stage 4.
 */

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type TimeRange = { start: string; end: string }; // "HH:mm"

export type ScheduleSettings = {
  timezone: string;
  weeklyHours: Record<Weekday, TimeRange[]>;
  slotStepMinutes: number;
  bufferMinutes: number;
  minNoticeHours: number;
  maxAdvanceDays: number;
  allowedDurations: number[]; // minutes
  /** Specific dates (YYYY-MM-DD, studio time) that are fully closed. */
  closedDates: string[];
};

export type Interval = { start: Date; end: Date };

const WEEKDAYS: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Creating a formatter is ~100× slower than using one, and slot lists need thousands of conversions. */
function perZone(options: Intl.DateTimeFormatOptions, locale: string) {
  const cache = new Map<string, Intl.DateTimeFormat>();
  return (timeZone: string) => {
    let f = cache.get(timeZone);
    if (!f) cache.set(timeZone, (f = new Intl.DateTimeFormat(locale, { ...options, timeZone })));
    return f;
  };
}
const dateFormat = perZone({ year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");
const partsFormat = perZone(
  { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" },
  "en-US",
);

/** Offset of `tz` from UTC at instant `date`, in minutes (e.g. +120 for Riga in winter). */
export function tzOffsetMinutes(date: Date, tz: string): number {
  const parts = partsFormat(tz).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Convert a wall-clock date + time in `tz` to a UTC instant. */
export function zonedToUtc(dateISO: string, time: string, tz: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let offset = tzOffsetMinutes(new Date(guess), tz);
  let result = guess - offset * 60000;
  // Re-check once: the offset may differ at the corrected instant (DST boundary).
  const offset2 = tzOffsetMinutes(new Date(result), tz);
  if (offset2 !== offset) {
    offset = offset2;
    result = guess - offset * 60000;
  }
  return new Date(result);
}

/** YYYY-MM-DD of an instant in `tz`. */
export function zonedDateISO(date: Date, tz: string): string {
  return dateFormat(tz).format(date);
}

/** Weekday of a calendar date (timezone-independent). */
export function weekdayOf(dateISO: string): Weekday {
  const [y, m, d] = dateISO.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** What is left of `a` after removing `b` (0, 1 or 2 pieces). */
export function subtractInterval(a: Interval, b: Interval): Interval[] {
  if (!overlaps(a, b)) return [a];
  return [
    ...(a.start < b.start ? [{ start: a.start, end: b.start }] : []),
    ...(b.end < a.end ? [{ start: b.end, end: a.end }] : []),
  ];
}

/**
 * Free start slots for a date.
 * @param busy  Existing bookings / blocked periods / external busy time. Buffer is applied around them.
 */
export function getAvailableSlots(params: {
  dateISO: string;
  durationMinutes: number;
  settings: ScheduleSettings;
  busy: Interval[];
  now: Date;
}): Interval[] {
  const { dateISO, durationMinutes, settings, busy, now } = params;
  const tz = settings.timezone;

  if (settings.closedDates.includes(dateISO)) return [];

  const today = zonedDateISO(now, tz);
  if (dateISO < today || dateISO > addDaysISO(today, settings.maxAdvanceDays)) return [];

  const earliest = new Date(now.getTime() + settings.minNoticeHours * 3600_000);
  const bufferMs = settings.bufferMinutes * 60000;
  const durationMs = durationMinutes * 60000;
  const stepMs = settings.slotStepMinutes * 60000;

  const result: Interval[] = [];
  for (const range of settings.weeklyHours[weekdayOf(dateISO)] ?? []) {
    const open = zonedToUtc(dateISO, range.start, tz).getTime();
    const close = zonedToUtc(dateISO, range.end, tz).getTime();
    for (let t = open; t + durationMs <= close; t += stepMs) {
      const slot = { start: new Date(t), end: new Date(t + durationMs) };
      if (slot.start < earliest) continue;
      const padded = { start: new Date(t - bufferMs), end: new Date(t + durationMs + bufferMs) };
      if (busy.some((b) => overlaps(padded, b))) continue;
      result.push(slot);
    }
  }
  return result;
}

/** Days (YYYY-MM-DD) from today that have working hours and aren't closed. */
export function bookableDays(settings: ScheduleSettings, now: Date): string[] {
  const today = zonedDateISO(now, settings.timezone);
  const days: string[] = [];
  for (let i = 0; i <= settings.maxAdvanceDays; i++) {
    const d = addDaysISO(today, i);
    if (settings.closedDates.includes(d)) continue;
    if ((settings.weeklyHours[weekdayOf(d)] ?? []).length === 0) continue;
    days.push(d);
  }
  return days;
}
