import "server-only";
import type { Locale } from "@/i18n/config";
import { zonedDateISO } from "@/domain/availability";
import { db } from "./db";
import { clientNotices } from "./bookings";
import { channels, enqueue } from "./notify";
import { formatWhen } from "./notify-templates";
import { getSchedule } from "./schedule";
import { siteName } from "./site-name";

const HOUR = 3_600_000;

/**
 * Queues "your session is tomorrow" messages for confirmed sessions (tomorrow = studio time zone).
 * Works with a scheduler that runs every few minutes or once a day: one reminder per session time.
 * Nothing is queued for a channel that isn't connected, so no stale reminders go out once it is.
 */
export async function queueReminders(now = new Date()): Promise<number> {
  const reachable = [...(channels.email() ? [{ email: { not: null } }] : []), ...(channels.telegram() ? [{ telegramChatId: { not: null } }] : [])];
  if (!reachable.length) return 0;
  const { timezone: tz } = await getSchedule();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz }).format(now));
  if (hour < 8 || hour >= 21) return 0; // nobody wants this email at night

  const [y, m, d] = zonedDateISO(now, tz).split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const candidates = await db.booking.findMany({
    where: {
      status: "CONFIRMED",
      anonymizedAt: null,
      OR: reachable,
      startsAt: { gt: now, lt: new Date(now.getTime() + 50 * HOUR) },
      // Just confirmed or moved: that email already names the time.
      statusChanges: { none: { to: "CONFIRMED", createdAt: { gt: new Date(now.getTime() - 12 * HOUR) } } },
    },
  });
  const due = candidates.filter((b) => zonedDateISO(b.startsAt!, tz) === tomorrow && b.remindedFor?.getTime() !== b.startsAt!.getTime());
  if (!due.length) return 0;

  const site = await siteName();
  const services = new Map((await db.service.findMany({ where: { id: { in: due.map((b) => b.serviceId) } }, select: { id: true, title: true } })).map((s) => [s.id, s.title as Record<string, string>]));
  let queued = 0;
  for (const b of due) {
    const locale = (["ru", "lv", "en"].includes(b.locale) ? b.locale : "ru") as Locale;
    const messages = clientNotices(b, locale, "reminder", {
      site,
      ref: b.publicRef,
      service: services.get(b.serviceId)?.[locale] ?? b.serviceTitle,
      name: b.name,
      when: formatWhen(b.startsAt!, b.endsAt!, locale, tz),
    });
    await db.$transaction(async (tx) => {
      // Claim first: two overlapping runs, or a cancellation in between, never produce a wrong email.
      const { count } = await tx.booking.updateMany({
        where: { id: b.id, status: "CONFIRMED", startsAt: b.startsAt, OR: [{ remindedFor: null }, { remindedFor: { not: b.startsAt! } }] },
        data: { remindedFor: b.startsAt },
      });
      if (!count) return;
      await enqueue(tx, messages);
      queued++;
    });
  }
  return queued;
}
