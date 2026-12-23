import "server-only";
import { siteUrl } from "./site-url";
import { siteName } from "./site-name";
import { removeOrphanMedia } from "./media";
import type { Locale } from "@/i18n/config";
import { localizedPath } from "@/i18n/config";
import { db } from "./db";
import { keyedHash, randomToken, sha256 } from "./crypto";
import { rateLimit } from "./rate-limit";
import { enqueue, ownerEmail } from "./notify";
import { verifyTurnstile } from "./turnstile";

/**
 * GDPR tools: data access / deletion requests (confirmed by email), export, anonymization
 * and the retention job. Nothing here deletes bookings outright: personal fields are blanked
 * (anonymized) so statistics and the schedule history stay consistent.
 */

const TOKEN_HOURS = 48;

const texts = {
  ru: {
    subject: "Подтвердите запрос о персональных данных",
    body: (site: string, kind: string, link: string) =>
      `Здравствуйте!\n\nКто-то (надеемся, вы) отправил на сайте ${site} запрос: ${kind}.\nЧтобы подтвердить, откройте ссылку и нажмите кнопку «Подтвердить» (ссылка действует 48 часов):\n${link}\n\nЕсли это были не вы — просто проигнорируйте письмо.\n${site}`,
    access: "получить копию ваших данных",
    delete: "удалить ваши данные",
    doneSubject: "Ваш запрос о персональных данных выполнен",
    done: (site: string, kind: string, note?: string | null) => `Здравствуйте!\n\nВаш запрос (${kind}) выполнен.${note ? `\n\n${note}` : ""}\n\n${site}`,
    rejectedSubject: "Ваш запрос о персональных данных",
    rejected: (site: string, kind: string, note?: string | null) => `Здравствуйте!\n\nМы не можем выполнить запрос (${kind}).${note ? `\n\nПричина: ${note}` : ""}\n\n${site}`,
  },
  lv: {
    subject: "Apstipriniet pieprasījumu par personas datiem",
    body: (site: string, kind: string, link: string) =>
      `Labdien!\n\nKāds (cerams, jūs) ${site} vietnē nosūtīja pieprasījumu: ${kind}.\nLai apstiprinātu, atveriet saiti un nospiediet pogu „Apstiprināt” (saite ir derīga 48 stundas):\n${link}\n\nJa tas nebijāt jūs, vienkārši ignorējiet šo vēstuli.\n${site}`,
    access: "saņemt jūsu datu kopiju",
    delete: "dzēst jūsu datus",
    doneSubject: "Jūsu pieprasījums par personas datiem ir izpildīts",
    done: (site: string, kind: string, note?: string | null) => `Labdien!\n\nJūsu pieprasījums (${kind}) ir izpildīts.${note ? `\n\n${note}` : ""}\n\n${site}`,
    rejectedSubject: "Jūsu pieprasījums par personas datiem",
    rejected: (site: string, kind: string, note?: string | null) => `Labdien!\n\nMēs nevaram izpildīt pieprasījumu (${kind}).${note ? `\n\nIemesls: ${note}` : ""}\n\n${site}`,
  },
  en: {
    subject: "Confirm your personal data request",
    body: (site: string, kind: string, link: string) =>
      `Hello,\n\nSomeone (hopefully you) sent a request on the ${site} website to ${kind}.\nTo confirm, open the link and press “Confirm” (valid for 48 hours):\n${link}\n\nIf it wasn't you, just ignore this email.\n${site}`,
    access: "get a copy of your data",
    delete: "delete your data",
    doneSubject: "Your personal data request is complete",
    done: (site: string, kind: string, note?: string | null) => `Hello,\n\nYour request (${kind}) has been completed.${note ? `\n\n${note}` : ""}\n\n${site}`,
    rejectedSubject: "Your personal data request",
    rejected: (site: string, kind: string, note?: string | null) => `Hello,\n\nWe can't complete the request (${kind}).${note ? `\n\nReason: ${note}` : ""}\n\n${site}`,
  },
} as const;

const loc = (l: string): Locale => (["ru", "lv", "en"].includes(l) ? (l as Locale) : "ru");

export type CreateRequestResult = { ok: true } | { ok: false; error: "invalid" | "spam" | "rate_limited" };

/**
 * Always answers the same way whether or not we hold data for this email,
 * so the form can't be used to find out who is a client.
 */
export async function createDataRequest(
  input: { email: string; kind: "ACCESS" | "DELETE"; locale: Locale; startedAt: number; website?: string; turnstileToken?: string },
  ip: string,
): Promise<CreateRequestResult> {
  if (input.website) return { ok: false, error: "spam" };
  if (!(await verifyTurnstile(input.turnstileToken, ip))) return { ok: false, error: "spam" };
  if (Date.now() - input.startedAt < 2000) return { ok: false, error: "spam" };
  const email = input.email.trim().toLowerCase();
  const perHour = Number(process.env.BOOKING_RATE_LIMIT_PER_HOUR) || 5;
  const ok = (await rateLimit(`privacy:ip:${keyedHash(ip)}`, perHour, 3600)) && (await rateLimit(`privacy:email:${keyedHash(email)}`, Math.max(3, perHour / 2), 3600));
  if (!ok) return { ok: false, error: "rate_limited" };

  const token = randomToken();
  const site = await siteName();
  const t = texts[input.locale];
  const link = `${siteUrl()}${localizedPath(input.locale, "dataRequest", { query: { token } })}`;
  await db.$transaction(async (tx) => {
    const r = await tx.dataRequest.create({
      data: { email, kind: input.kind, locale: input.locale, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TOKEN_HOURS * 3_600_000), ipHash: keyedHash(ip) },
    });
    await enqueue(tx, [{ channel: "EMAIL", kind: "privacy.verify", recipient: email, subject: t.subject, body: t.body(site, input.kind === "ACCESS" ? t.access : t.delete, link) }]);
    void r;
  });
  return { ok: true };
}

export type ConfirmResult = { ok: true; kind: "ACCESS" | "DELETE" } | { ok: false; error: "invalid" | "expired" | "done" };

/** Confirms by token (POST from the confirmation page — never on a plain GET, which mail scanners open). */
export async function confirmDataRequest(token: string): Promise<ConfirmResult> {
  const r = await db.dataRequest.findUnique({ where: { tokenHash: sha256(token) } });
  if (!r) return { ok: false, error: "invalid" };
  if (r.status !== "UNVERIFIED") return { ok: false, error: "done" };
  if (r.expiresAt < new Date()) return { ok: false, error: "expired" };
  await db.$transaction(async (tx) => {
    await tx.dataRequest.update({ where: { id: r.id }, data: { status: "VERIFIED", verifiedAt: new Date() } });
    const to = ownerEmail();
    if (to) {
      await enqueue(tx, [
        {
          channel: "EMAIL",
          kind: "privacy.owner",
          recipient: to,
          subject: `GDPR-запрос: ${r.kind === "ACCESS" ? "доступ к данным" : "удаление данных"}`,
          body: `Подтверждён запрос (${r.kind === "ACCESS" ? "копия данных" : "удаление данных"}) от ${r.email}.\nПо GDPR ответить нужно в течение месяца.\nОткрыть: ${siteUrl()}/admin/privacy`,
        },
      ]);
    }
  });
  return { ok: true, kind: r.kind };
}

/** Everything we store about a person (by email): bookings with history, messages sent to them. */
export async function exportDataFor(email: string) {
  const e = email.toLowerCase();
  const bookings = await db.booking.findMany({
    where: { email: e },
    orderBy: { createdAt: "asc" },
    include: { statusChanges: { select: { from: true, to: true, createdAt: true, notifiedClient: true } } },
  });
  const messages = await db.outboxMessage.findMany({ where: { recipient: e }, select: { kind: true, subject: true, status: true, createdAt: true, sentAt: true } });
  const requests = await db.dataRequest.findMany({ where: { email: e }, select: { kind: true, status: true, createdAt: true, verifiedAt: true, completedAt: true } });
  return {
    exportedAt: new Date().toISOString(),
    controllerNote: `Export of personal data held by the ${await siteName()} website (GDPR Art. 15).`,
    email: e,
    // Explicit fields: internal notes and technical hashes are not personal data about the requester.
    bookings: bookings.map((b) => ({
      number: b.publicRef,
      service: b.serviceTitle,
      type: b.type,
      status: b.status,
      startsAt: b.startsAt,
      endsAt: b.endsAt,
      name: b.name,
      email: b.email,
      phone: b.phone,
      preferredContact: b.preferredContact,
      comment: b.comment,
      answers: b.answers,
      language: b.locale,
      consentGivenAt: b.consentAt,
      consentVersion: b.consentVersion,
      createdAt: b.createdAt,
      history: b.statusChanges,
    })),
    emailsSent: messages,
    dataRequests: requests,
  };
}

const ANON = "—";

/** Blank personal fields of the given bookings and remove messages that contain their data. */
async function anonymizeBookings(ids: string[]) {
  if (!ids.length) return 0;
  const rows = await db.booking.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } });
  const emails = rows.flatMap((r) => r.email ?? []);
  await db.$transaction([
    db.outboxMessage.deleteMany({ where: { OR: [{ bookingId: { in: ids } }, { recipient: { in: emails } }] } }),
    db.bookingStatusChange.updateMany({ where: { bookingId: { in: ids } }, data: { note: null } }),
    ...rows.map((r) =>
      db.booking.update({
        where: { id: r.id },
        data: {
          name: ANON,
          email: `anonymized-${r.id}@invalid`,
          telegramChatId: null,
          phone: null,
          comment: null,
          answers: {},
          internalNotes: null,
          ipHash: null,
          anonymizedAt: new Date(),
        },
      }),
    ),
  ]);
  return rows.length;
}

export async function anonymizeEmail(email: string) {
  const ids = (await db.booking.findMany({ where: { email: email.toLowerCase(), anonymizedAt: null }, select: { id: true } })).map((b) => b.id);
  return anonymizeBookings(ids);
}

export async function anonymizeBooking(id: string) {
  return anonymizeBookings([id]);
}

export async function finishDataRequest(id: string, outcome: "COMPLETED" | "REJECTED", note: string | null, notify: boolean) {
  const r = await db.dataRequest.findUnique({ where: { id } });
  if (!r || r.status !== "VERIFIED") return false;
  const t = texts[loc(r.locale)];
  const site = await siteName();
  const kindText = r.kind === "ACCESS" ? t.access : t.delete;
  await db.$transaction(async (tx) => {
    await tx.dataRequest.update({ where: { id }, data: { status: outcome, completedAt: new Date(), note } });
    if (notify) {
      await enqueue(tx, [
        outcome === "COMPLETED"
          ? { channel: "EMAIL", kind: "privacy.done", recipient: r.email, subject: t.doneSubject, body: t.done(site, kindText, note) }
          : { channel: "EMAIL", kind: "privacy.rejected", recipient: r.email, subject: t.rejectedSubject, body: t.rejected(site, kindText, note) },
      ]);
    }
  });
  return true;
}

export async function getPrivacySettings() {
  return (await db.privacySettings.findUnique({ where: { id: 1 } })) ?? { id: 1, retentionEnabled: false, completedMonths: 24, closedMonths: 6, lastRunAt: null, lastRunAnonymized: 0 };
}

const monthsAgo = (n: number, now: Date) => {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d;
};

/**
 * Retention job (cron). Anonymizes bookings past their retention period — only when the owner
 * has enabled it — and always cleans purely technical data (old login attempts, expired sessions,
 * stale rate-limit buckets, unconfirmed data requests).
 */
export async function runRetention(now = new Date()) {
  const s = await getPrivacySettings();
  let anonymized = 0;
  if (s.retentionEnabled) {
    const done = monthsAgo(s.completedMonths, now);
    const closed = monthsAgo(s.closedMonths, now);
    const ids = (
      await db.booking.findMany({
        where: {
          anonymizedAt: null,
          OR: [
            // CONFIRMED too: a session nobody marked as completed must not keep personal data forever.
            { status: { in: ["COMPLETED", "CONFIRMED"] }, OR: [{ endsAt: { lt: done } }, { endsAt: null, updatedAt: { lt: done } }] },
            { status: { in: ["REJECTED", "CANCELLED"] }, updatedAt: { lt: closed } },
            // Requests nobody answered and whose time (if any) has long passed.
            { status: { in: ["NEW", "IN_REVIEW"] }, createdAt: { lt: closed }, OR: [{ startsAt: null }, { startsAt: { lt: closed } }] },
          ],
        },
        select: { id: true },
        take: 1000,
      })
    ).map((b) => b.id);
    anonymized = await anonymizeBookings(ids);
  }
  const day = 86_400_000;
  await db.$transaction([
    db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 90 * day) } } }),
    db.authSession.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.telegramChat.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - 365 * day) } } }),
    db.telegramDraft.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - day) } } }),
    db.telegramRelay.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 90 * day) } } }),
    db.passwordReset.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.rateLimitBucket.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 2 * day) } } }),
    db.dataRequest.deleteMany({ where: { status: "UNVERIFIED", expiresAt: { lt: new Date(now.getTime() - 30 * day) } } }),
    db.privacySettings.upsert({ where: { id: 1 }, update: { lastRunAt: now, lastRunAnonymized: anonymized }, create: { id: 1, lastRunAt: now, lastRunAnonymized: anonymized } }),
  ]);
  // Uploaded files nobody uses. A storage outage must not fail the job.
  const removedFiles = await removeOrphanMedia(now).catch((e) => {
    console.error("[retention] files", e);
    return 0;
  });
  return { anonymized, removedFiles, retentionEnabled: s.retentionEnabled };
}
