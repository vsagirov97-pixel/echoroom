import "server-only";
import { addDaysISO, zonedDateISO, zonedToUtc, type Interval } from "@/domain/availability";
import { getBusy, getSchedule, type StudioSchedule } from "./schedule";

/**
 * What the public "free times" request needs from the database, kept in memory for a few seconds.
 * However many requests arrive, each server process asks the database at most once per TTL, so a flood of
 * them can't starve bookings and the admin panel of connections. Being a little out of date is safe:
 * the time is checked again, against live data, when a booking is stored.
 */
const TTL_MS = 5_000;

export type Snapshot = { at: number; schedule: StudioSchedule; busy: Interval[]; daysByDuration: Map<number, string[]> };

// globalThis: route handlers and server actions may be bundled separately but must share one copy.
const store = globalThis as unknown as { availabilitySnapshot?: { at: number; data: Promise<Snapshot> } };

export async function loadSnapshot(now = new Date()): Promise<Snapshot> {
  const schedule = await getSchedule();
  const tz = schedule.timezone;
  const today = zonedDateISO(now, tz);
  const end = addDaysISO(today, schedule.maxAdvanceDays + 1);
  const busy = await getBusy(zonedToUtc(today, "00:00", tz), zonedToUtc(end, "00:00", tz));
  return { at: now.getTime(), schedule, busy, daysByDuration: new Map() };
}

export function cachedSnapshot(): Promise<Snapshot> {
  const now = Date.now();
  const current = store.availabilitySnapshot;
  if (current && now - current.at < TTL_MS) return current.data;
  const entry = { at: now, data: loadSnapshot() };
  store.availabilitySnapshot = entry;
  entry.data.catch(() => {
    if (store.availabilitySnapshot === entry) store.availabilitySnapshot = undefined; // retry on the next request
  });
  return entry.data;
}

/** Call after anything that changes free time (booking, status, schedule, blocked period). */
export function forgetSnapshot() {
  store.availabilitySnapshot = undefined;
}
