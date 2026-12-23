import "server-only";
import { siteUrl } from "./site-url";
import { siteName } from "./site-name";
import { googleBusy } from "./google-calendar";
import type { Locale } from "@/i18n/config";
import { toServiceItem } from "./content";
import { addDaysISO, getAvailableSlots, overlaps, subtractInterval, zonedDateISO, zonedToUtc } from "@/domain/availability";
import { bookingRequestSchema, calendarAnswers, orderAnswers, projectAnswers, telegramRequestSchema } from "@/domain/booking-schema";
import type { BookingStatus, ContactMethod, Prisma } from "@/generated/prisma/client";
import { db, isOverlapError } from "./db";
import { keyedHash } from "./crypto";
import { rateLimit } from "./rate-limit";
import { verifyTurnstile } from "./turnstile";
import { forgetSnapshot, loadSnapshot, type Snapshot } from "./availability-snapshot";
import { getBusy, getSchedule, mayHoldSlot, releaseExpiredHolds } from "./schedule";
import { enqueue, ownerEmail } from "./notify";
import { telegramOwner } from "./telegram-api";
import { clientMessage, clientTelegram, formatWhen, ownerNewBooking, type ClientEvent } from "./notify-templates";

/** Version of the privacy text the visitor agreed to. Bump when the policy changes. */
export const CONSENT_VERSION = "privacy-draft-2026-12";
/** Requests submitted faster than this after the form opened are treated as bots. */
const MIN_FILL_MS = 3000;
const DAY_MS = 86_400_000;

export type CreateBookingResult =
  | { ok: true; ref: string }
  | { ok: false; error: "invalid" | "spam" | "rate_limited" | "unknown_service" | "slot_unavailable" | "slot_taken"; fields?: string[] };

// ——— Availability ———

/** Free days and times. `snapshot` lets the public route answer from memory; without it the data is read now. */
export async function getPublicAvailability(dateISO: string | null, durationMinutes: number, snapshot?: Snapshot) {
  const { schedule, busy, daysByDuration } = snapshot ?? (await loadSnapshot());
  if (!schedule.allowedDurations.includes(durationMinutes)) return null;
  const now = new Date();
  const slotsFor = (d: string) => getAvailableSlots({ dateISO: d, durationMinutes, settings: schedule, busy, now });

  let days = daysByDuration.get(durationMinutes);
  if (!days) {
    days = [];
    const today = zonedDateISO(now, schedule.timezone);
    const last = addDaysISO(today, schedule.maxAdvanceDays);
    for (let d = today; d <= last && days.length < 30; d = addDaysISO(d, 1)) if (slotsFor(d).length) days.push(d);
    daysByDuration.set(durationMinutes, days);
  }

  return {
    timezone: schedule.timezone,
    allowedDurations: schedule.allowedDurations,
    days,
    // Only free start times are returned — nothing about other people's bookings.
    slots: dateISO ? slotsFor(dateISO).map((s) => s.start.toISOString()) : [],
  };
}

// ——— Booking numbers ———

async function nextPublicRef(tx: Prisma.TransactionClient, year: number) {
  const [row] = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "BookingCounter" ("year", "value") VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE SET "value" = "BookingCounter"."value" + 1
    RETURNING "value"`;
  return `ER-${year}-${String(row.value).padStart(4, "0")}`;
}

const contactMap: Record<string, ContactMethod> = { phone: "PHONE", email: "EMAIL", telegram: "TELEGRAM", whatsapp: "WHATSAPP" };

/** What a client is told about a request: in Telegram if it came from there, by email if there is one. */
export function clientNotices(b: { id: string; email: string | null; telegramChatId: string | null }, locale: Locale, event: ClientEvent, info: Parameters<typeof clientMessage>[2]) {
  const msg = clientMessage(locale, event, info);
  return [
    ...(b.email ? [{ channel: "EMAIL" as const, kind: `booking.${event}.client`, bookingId: b.id, recipient: b.email, subject: msg.subject, body: msg.body }] : []),
    ...(b.telegramChatId ? [{ channel: "TELEGRAM" as const, kind: `booking.${event}.client`, bookingId: b.id, recipient: b.telegramChatId, body: clientTelegram(locale, event, info) }] : []),
  ];
}

// ——— Create ———

/**
 * `ip` identifies the sender for the hourly limit. `telegram`: the request was filled in inside the bot,
 * where Telegram itself vouches for the sender, so the bot checks of the website's form don't apply.
 */
export async function createBooking(raw: unknown, ip: string, now = new Date(), telegram?: { chatId: string }): Promise<CreateBookingResult> {
  const parsed = (telegram ? telegramRequestSchema : bookingRequestSchema).safeParse(raw);
  if (!parsed.success) {
    // Honeypot filled → looks like a bot; answer the same way as other spam.
    if (typeof raw === "object" && raw && "website" in raw && (raw as { website?: unknown }).website) return { ok: false, error: "spam" };
    return { ok: false, error: "invalid", fields: [...new Set(parsed.error.issues.map((i) => i.path.join(".")))] };
  }
  const req = parsed.data;
  if (!telegram && now.getTime() - req.startedAt < MIN_FILL_MS) return { ok: false, error: "spam" };

  if (!telegram && !(await verifyTurnstile(req.turnstileToken, ip))) return { ok: false, error: "spam" };

  // Read directly (not from the page cache): a service switched off a second ago must not be bookable.
  const row = await db.service.findFirst({ where: { id: req.serviceId, isActive: true } });
  const service = row ? toServiceItem(row) : null;
  if (!service) return { ok: false, error: "unknown_service" };

  // Answers must match the service's form (the union schema accepts any of the three).
  const answersSchema = service.bookingMode === "calendar" ? calendarAnswers : service.bookingMode === "order" ? orderAnswers : projectAnswers;
  const answers = answersSchema.safeParse(req.answers);
  if (!answers.success) return { ok: false, error: "invalid", fields: answers.error.issues.map((i) => `answers.${i.path.join(".")}`) };

  const ipHash = keyedHash(ip);
  const email = req.contact.email?.toLowerCase() ?? null;
  // Defaults: 5 requests/hour per IP, 3 per email. Override with BOOKING_RATE_LIMIT_PER_HOUR (e.g. for automated tests).
  const perHour = Number(process.env.BOOKING_RATE_LIMIT_PER_HOUR) || 5;
  const allowed =
    (await rateLimit(`booking:ip:${ipHash}`, perHour, 3600)) &&
    (!email || (await rateLimit(`booking:email:${keyedHash(email)}`, Math.max(3, Math.ceil(perHour / 2)), 3600)));
  if (!allowed) return { ok: false, error: "rate_limited" };

  const schedule = await getSchedule();
  let startsAt: Date | null = null;
  let endsAt: Date | null = null;
  let hold = false;

  if (service.bookingMode === "calendar") {
    if (!req.slot) return { ok: false, error: "invalid", fields: ["slot"] };
    const start = new Date(req.slot.start);
    const duration = req.slot.durationMinutes;
    if (!schedule.allowedDurations.includes(duration)) return { ok: false, error: "invalid", fields: ["slot.durationMinutes"] };
    // The requested start must be one of the slots we would offer right now.
    await releaseExpiredHolds(now);
    const dateISO = zonedDateISO(start, schedule.timezone);
    const dayStart = zonedToUtc(dateISO, "00:00", schedule.timezone);
    const busy = await getBusy(new Date(dayStart.getTime() - 86_400_000), new Date(dayStart.getTime() + 2 * 86_400_000), { fresh: true });
    const offered = getAvailableSlots({ dateISO, durationMinutes: duration, settings: schedule, busy, now });
    if (!offered.some((s) => s.start.getTime() === start.getTime())) return { ok: false, error: "slot_unavailable" };
    startsAt = start;
    endsAt = new Date(start.getTime() + duration * 60_000);
    hold = await mayHoldSlot(dayStart, zonedToUtc(addDaysISO(dateISO, 1), "00:00", schedule.timezone), now);
  }

  const locale = req.locale as Locale;
  // Stored title = admin language (Russian); client messages use the client's language.
  const serviceTitle = service.title.ru;
  const clientServiceTitle = service.title[locale];
  const tz = schedule.timezone;
  const [site, telegramChat] = await Promise.all([siteName(), telegramOwner()]);

  try {
    const booking = await db.$transaction(async (tx) => {
      const ref = await nextPublicRef(tx, Number(zonedDateISO(now, tz).slice(0, 4)));
      const b = await tx.booking.create({
        data: {
          publicRef: ref,
          type: service.bookingMode === "calendar" ? "SESSION" : service.bookingMode === "order" ? "ORDER" : "PROJECT",
          serviceId: service.id,
          serviceTitle,
          answers: answers.data as Prisma.InputJsonValue,
          startsAt,
          endsAt,
          bufferMinutes: startsAt ? schedule.bufferMinutes : 0,
          holdsSlot: hold,
          // Without a hold it counts as expired at once: the admin panel then warns that the time may be taken.
          holdExpiresAt: startsAt ? new Date(now.getTime() + (hold ? schedule.pendingHoldHours * 3_600_000 : 0)) : null,
          name: req.contact.name,
          email,
          telegramChatId: telegram?.chatId ?? null,
          phone: req.contact.phone || null,
          preferredContact: contactMap[req.contact.preferredContact],
          comment: req.contact.comment || null,
          locale,
          consentAt: now,
          consentVersion: CONSENT_VERSION,
          ipHash,
          statusChanges: { create: { from: null, to: "NEW" } },
        },
      });

      const info = { site, ref, service: clientServiceTitle, name: b.name, when: startsAt && endsAt ? formatWhen(startsAt, endsAt, locale, tz) : undefined };
      const ownerInfo = {
        ...info,
        service: serviceTitle,
        when: startsAt && endsAt ? formatWhen(startsAt, endsAt, "ru", tz) : undefined,
        email,
        phone: b.phone,
        contact: req.contact.preferredContact,
        adminUrl: `${siteUrl()}/admin/bookings/${b.id}`,
      };
      const owner = ownerNewBooking(ownerInfo);
      const to = ownerEmail();
      await enqueue(tx, [
        ...(to ? [{ channel: "EMAIL" as const, kind: "booking.created.owner", bookingId: b.id, recipient: to, subject: owner.subject, body: owner.body }] : []),
        ...(telegramChat
          ? [{ channel: "TELEGRAM" as const, kind: "booking.created.owner", bookingId: b.id, recipient: telegramChat, body: owner.telegram }]
          : []),
        // The bot itself shows that the request has been sent.
        ...(telegram ? [] : clientNotices(b, locale, "created", info)),
      ]);
      return b;
    });
    forgetSnapshot();
    return { ok: true, ref: booking.publicRef };
  } catch (e) {
    // Another request took an overlapping slot between our check and the insert.
    if (isOverlapError(e)) return { ok: false, error: "slot_taken" };
    throw e;
  }
}

// ——— Status changes (admin) ———

const transitions: Record<BookingStatus, BookingStatus[]> = {
  NEW: ["IN_REVIEW", "CONFIRMED", "REJECTED", "CANCELLED"],
  IN_REVIEW: ["CONFIRMED", "REJECTED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export function allowedTransitions(status: BookingStatus) {
  return transitions[status];
}

export type ChangeStatusInput = {
  bookingId: string;
  to: BookingStatus;
  /** Null: the owner, from the linked Telegram chat. */
  byUserId: string | null;
  note?: string;
  notifyClient: boolean;
  /** New start (ISO): confirm at a different time, or move a session that is already confirmed (to = CONFIRMED). */
  newStart?: string;
};

export type ChangeStatusResult = { ok: true } | { ok: false; error: "not_found" | "bad_transition" | "slot_taken" | "blocked" | "past_time" | "same_time" | "invalid_time" };

export async function changeStatus(input: ChangeStatusInput): Promise<ChangeStatusResult> {
  const [schedule, site] = await Promise.all([getSchedule(), siteName()]);
  // An expired hold of another request must not get in the way of the owner's decision.
  await releaseExpiredHolds();
  const requested = input.newStart ? new Date(input.newStart) : null;
  if (requested && Number.isNaN(requested.getTime())) return { ok: false, error: "invalid_time" };
  // Asked outside the transaction: Google may take seconds to answer. A day around covers any session length.
  const google = requested && input.to === "CONFIRMED" ? await googleBusy(new Date(requested.getTime() - DAY_MS), new Date(requested.getTime() + DAY_MS), { fresh: true }) : [];
  try {
    const result = await db.$transaction(async (tx) => {
      // Lock the row: two admins (or a double click) are handled one after the other.
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE`;
      const b = await tx.booking.findUnique({ where: { id: input.bookingId } });
      if (!b) return { ok: false, error: "not_found" } as const;
      const moving = b.status === "CONFIRMED" && input.to === "CONFIRMED" && Boolean(b.startsAt);
      if (!moving && !transitions[b.status].includes(input.to)) return { ok: false, error: "bad_transition" } as const;

      let startsAt = b.startsAt;
      let endsAt = b.endsAt;
      let rescheduled = false;
      if (input.to === "CONFIRMED" && b.startsAt && b.endsAt) {
        const own = { start: b.startsAt, end: b.endsAt };
        const start = requested ?? own.start;
        const target = { start, end: new Date(start.getTime() + (own.end.getTime() - own.start.getTime())) };
        rescheduled = start.getTime() !== own.start.getTime();
        startsAt = target.start;
        endsAt = target.end;
        if (moving && !rescheduled) return { ok: false, error: "same_time" } as const;
        if (rescheduled && target.start <= new Date()) return { ok: false, error: "past_time" } as const;
        if (await tx.blockedPeriod.count({ where: { startsAt: { lt: target.end }, endsAt: { gt: target.start } } })) return { ok: false, error: "blocked" } as const;
        // Google is checked only for a new time: at the requested one the owner may have added an event by hand.
        // This booking's own calendar event is not an obstacle to moving it.
        if (rescheduled) {
          const busy = b.gcalEventId ? google.flatMap((g) => subtractInterval(g, own)) : google;
          if (busy.some((g) => overlaps(g, target))) return { ok: false, error: "blocked" } as const;
        }
      }

      const active = input.to === "CONFIRMED" || input.to === "IN_REVIEW";
      // Confirming re-acquires the slot (even if the hold had expired); the DB constraint rejects overlaps.
      const holdsSlot = Boolean(startsAt) && (input.to === "CONFIRMED" || (input.to === "IN_REVIEW" && b.holdsSlot));
      await tx.booking.update({
        where: { id: b.id },
        data: { status: input.to, startsAt, endsAt, holdsSlot: active ? holdsSlot : false },
      });

      const notify = input.notifyClient && ["CONFIRMED", "REJECTED", "CANCELLED"].includes(input.to);
      await tx.bookingStatusChange.create({
        data: { bookingId: b.id, from: b.status, to: input.to, byUserId: input.byUserId, note: input.note || null, notifiedClient: notify },
      });
      await tx.auditLog.create({
        data: { userId: input.byUserId, action: moving ? "booking.reschedule" : `booking.status.${input.to}`, entity: "Booking", entityId: b.id, diff: { from: b.status, to: input.to, rescheduled, ...(input.byUserId ? {} : { via: "telegram" }), ...(rescheduled ? { oldStart: b.startsAt?.toISOString(), newStart: startsAt?.toISOString() } : {}) } },
      });

      if (notify) {
        const locale = (["ru", "lv", "en"].includes(b.locale) ? b.locale : "ru") as Locale;
        const event = input.to === "CONFIRMED" ? (rescheduled ? "rescheduled" : "confirmed") : input.to === "REJECTED" ? "rejected" : "cancelled";
        const info = {
          site,
          ref: b.publicRef,
          service: ((await tx.service.findUnique({ where: { id: b.serviceId }, select: { title: true } }))?.title as Record<string, string> | undefined)?.[locale] ?? b.serviceTitle,
          name: b.name,
          when: startsAt && endsAt ? formatWhen(startsAt, endsAt, locale, schedule.timezone) : undefined,
          note: input.note,
        };
        await enqueue(tx, clientNotices(b, locale, event, info));
      }
      return { ok: true } as const;
    });
    forgetSnapshot();
    return result;
  } catch (e) {
    if (isOverlapError(e)) return { ok: false, error: "slot_taken" };
    throw e;
  }
}
