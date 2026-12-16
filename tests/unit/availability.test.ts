import { describe, expect, it } from "vitest";
import { bookableDays, getAvailableSlots, zonedToUtc, type ScheduleSettings } from "@/domain/availability";
import { switchLocalePath, toPublicPath } from "@/i18n/config";

const base: ScheduleSettings = {
  timezone: "Europe/Riga",
  weeklyHours: {
    mon: [{ start: "10:00", end: "14:00" }], tue: [{ start: "10:00", end: "14:00" }], wed: [{ start: "10:00", end: "14:00" }],
    thu: [{ start: "10:00", end: "14:00" }], fri: [{ start: "10:00", end: "14:00" }], sat: [{ start: "10:00", end: "14:00" }], sun: [],
  },
  slotStepMinutes: 60, bufferMinutes: 0, minNoticeHours: 0, maxAdvanceDays: 60, allowedDurations: [60], closedDates: [],
};
const now = new Date("2026-03-20T08:00:00Z");
const hours = (slots: { start: Date }[]) => slots.map((s) => s.start.toISOString().slice(11, 16));

describe("time zone", () => {
  it("converts Riga winter (UTC+2) and summer (UTC+3) wall time", () => {
    expect(zonedToUtc("2026-01-15", "10:00", "Europe/Riga").toISOString()).toBe("2026-01-15T08:00:00.000Z");
    expect(zonedToUtc("2026-07-15", "10:00", "Europe/Riga").toISOString()).toBe("2026-07-15T07:00:00.000Z");
  });
  it("handles the DST switch day (29 Mar 2026)", () => {
    // Clocks jump 03:00→04:00 local; 10:00 is already summer time.
    expect(zonedToUtc("2026-03-29", "10:00", "Europe/Riga").toISOString()).toBe("2026-03-29T07:00:00.000Z");
  });
});

describe("getAvailableSlots", () => {
  it("returns hourly slots within working hours", () => {
    const s = getAvailableSlots({ dateISO: "2026-03-23", durationMinutes: 60, settings: base, busy: [], now });
    expect(hours(s)).toEqual(["08:00", "09:00", "10:00", "11:00"]); // 10–14 Riga = 08–12 UTC
  });
  it("respects session length", () => {
    const s = getAvailableSlots({ dateISO: "2026-03-23", durationMinutes: 120, settings: base, busy: [], now });
    expect(hours(s)).toEqual(["08:00", "09:00", "10:00"]);
  });
  it("excludes busy intervals plus buffer (no double booking)", () => {
    const busy = [{ start: new Date("2026-03-23T09:00:00Z"), end: new Date("2026-03-23T10:00:00Z") }];
    const s = getAvailableSlots({ dateISO: "2026-03-23", durationMinutes: 60, settings: { ...base, bufferMinutes: 15 }, busy, now });
    expect(hours(s)).toEqual(["11:00"]);
  });
  it("closed weekdays, closed dates, past dates and the advance horizon return nothing", () => {
    const args = { durationMinutes: 60, busy: [], now };
    expect(getAvailableSlots({ ...args, dateISO: "2026-03-22", settings: base })).toEqual([]); // Sunday
    expect(getAvailableSlots({ ...args, dateISO: "2026-03-23", settings: { ...base, closedDates: ["2026-03-23"] } })).toEqual([]);
    expect(getAvailableSlots({ ...args, dateISO: "2026-03-19", settings: base })).toEqual([]);
    expect(getAvailableSlots({ ...args, dateISO: "2026-06-30", settings: base })).toEqual([]);
  });
  it("applies minimum notice", () => {
    const s = getAvailableSlots({ dateISO: "2026-03-20", durationMinutes: 60, settings: { ...base, minNoticeHours: 2 }, busy: [], now });
    expect(hours(s)).toEqual(["10:00", "11:00"]);
  });
  it("bookableDays skips Sundays", () => {
    expect(bookableDays(base, now).slice(0, 3)).toEqual(["2026-03-20", "2026-03-21", "2026-03-23"]);
  });
});

describe("localized routing", () => {
  it("maps internal and public paths to the same public URL", () => {
    expect(toPublicPath("/ru/booking")).toBe("/ru/bronirovanie");
    expect(toPublicPath("/ru/bronirovanie")).toBe("/ru/bronirovanie");
  });
  it("switches language including the service slug", () => {
    expect(switchLocalePath("/ru/uslugi/zapis-vokala", "lv")).toBe("/lv/pakalpojumi/vokala-ierakstisana");
    expect(switchLocalePath("/en/pricing", "ru")).toBe("/ru/ceny");
  });
});
