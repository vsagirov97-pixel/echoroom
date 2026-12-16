import "server-only";
import { db } from "./db";
import { defaultSchedule } from "@/content/schedule";
import type { Interval, ScheduleSettings, Weekday, TimeRange } from "@/domain/availability";

export type StudioSchedule = ScheduleSettings & { pendingHoldHours: number; confirmedByOwner: boolean };

/** Current schedule from the database (falls back to the technical defaults before the seed ran). */
export async function getSchedule(): Promise<StudioSchedule> {
  const row = await db.scheduleSettings.findUnique({ where: { id: 1 } });
  if (!row) return { ...defaultSchedule, pendingHoldHours: 24, confirmedByOwner: false };
  return {
    timezone: row.timezone,
    weeklyHours: row.weeklyHours as Record<Weekday, TimeRange[]>,
    slotStepMinutes: row.slotStepMinutes,
    bufferMinutes: row.bufferMinutes,
    minNoticeHours: row.minNoticeHours,
    maxAdvanceDays: row.maxAdvanceDays,
    allowedDurations: row.allowedDurations,
    closedDates: [],
    pendingHoldHours: row.pendingHoldHours,
    confirmedByOwner: row.confirmedByOwner,
  };
}

/**
 * Unconfirmed requests hold their slot only for `pendingHoldHours`. Called before every
 * availability check / booking insert, so an expired hold frees the time immediately.
 * The booking keeps its status — the owner still sees it (flagged as expired) in the admin panel.
 */
export async function releaseExpiredHolds(now = new Date()) {
  await db.booking.updateMany({
    where: { holdsSlot: true, status: { in: ["NEW", "IN_REVIEW"] }, holdExpiresAt: { lt: now } },
    data: { holdsSlot: false },
  });
}

/** Busy time between two instants: slot-holding bookings and blocked periods. Only times, no details. */
export async function getBusy(from: Date, to: Date): Promise<Interval[]> {
  const [bookings, blocks] = await Promise.all([
    db.booking.findMany({
      where: { holdsSlot: true, startsAt: { lt: to }, endsAt: { gt: from } },
      select: { startsAt: true, endsAt: true },
    }),
    db.blockedPeriod.findMany({ where: { startsAt: { lt: to }, endsAt: { gt: from } }, select: { startsAt: true, endsAt: true } }),
  ]);
  return [...bookings, ...blocks].map((b) => ({ start: b.startsAt!, end: b.endsAt! }));
}
