import "server-only";
import { db } from "./db";
import { googleBusy } from "./google-calendar";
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
 * booking insert or status change (the database constraint looks only at `holdsSlot`).
 * The booking keeps its status — the owner still sees it (flagged as expired) in the admin panel.
 */
export async function releaseExpiredHolds(now = new Date()) {
  await db.booking.updateMany({
    where: { holdsSlot: true, status: { in: ["NEW", "IN_REVIEW"] }, holdExpiresAt: { lt: now } },
    data: { holdsSlot: false },
  });
}

/**
 * Whether one more unconfirmed request may hold its time on the day [dayStart, dayEnd). Bots sending requests
 * from many addresses must not be able to close the calendar: above these limits a request is still
 * accepted, but its time stays open to others until the owner decides. Requests the owner has already
 * taken into work don't count.
 */
export async function mayHoldSlot(dayStart: Date, dayEnd: Date, now = new Date()): Promise<boolean> {
  const maxTotal = Number(process.env.BOOKING_MAX_PENDING_HOLDS) || 20;
  const maxPerDay = Math.ceil(maxTotal / 5);
  const where = { holdsSlot: true, status: "NEW" as const, holdExpiresAt: { gte: now } };
  const [total, sameDay] = await Promise.all([
    db.booking.count({ where: { ...where, startsAt: { gte: now } } }),
    db.booking.count({ where: { ...where, startsAt: { gte: dayStart, lt: dayEnd } } }),
  ]);
  return total < maxTotal && sameDay < maxPerDay;
}

/**
 * Busy time between two instants: slot-holding bookings, blocked periods and (if connected)
 * busy times from the studio's Google Calendar. Only times, never details.
 * `fresh` skips the Google cache — used right before a booking is stored.
 */
export async function getBusy(from: Date, to: Date, opts: { fresh?: boolean } = {}): Promise<Interval[]> {
  const [bookings, blocks, google] = await Promise.all([
    db.booking.findMany({
      where: {
        holdsSlot: true,
        startsAt: { lt: to },
        endsAt: { gt: from },
        // Expired holds don't count, whether or not they have been released yet.
        OR: [{ status: { notIn: ["NEW", "IN_REVIEW"] } }, { holdExpiresAt: null }, { holdExpiresAt: { gte: new Date() } }],
      },
      select: { startsAt: true, endsAt: true },
    }),
    db.blockedPeriod.findMany({ where: { startsAt: { lt: to }, endsAt: { gt: from } }, select: { startsAt: true, endsAt: true } }),
    googleBusy(from, to, opts),
  ]);
  return [...[...bookings, ...blocks].map((b) => ({ start: b.startsAt!, end: b.endsAt! })), ...google];
}
