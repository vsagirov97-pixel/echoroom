/** GDPR tools against the real database. Rows use @example.com and are removed afterwards. */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { anonymizeEmail, confirmDataRequest, createDataRequest, exportDataFor, runRetention } from "@/lib/server/privacy";

process.env.APP_SECRET ??= "integration-test-secret-0123456789abcdef";
process.env.BOOKING_RATE_LIMIT_PER_HOUR = "1000";

const EMAIL = "gdpr-it@example.com";
let settingsBackup: Awaited<ReturnType<typeof db.privacySettings.findUnique>> = null;

async function cleanup() {
  await db.outboxMessage.deleteMany({ where: { recipient: { endsWith: "@example.com" }, kind: { startsWith: "privacy" } } });
  await db.dataRequest.deleteMany({ where: { email: { endsWith: "@example.com" } } });
  await db.booking.deleteMany({ where: { OR: [{ email: { endsWith: "@example.com" } }, { publicRef: { startsWith: "GDPR-" } }] } });
}

const yearsAgo = (n: number) => new Date(Date.now() - n * 365 * 86_400_000);
const hourLater = (d: Date) => new Date(d.getTime() + 3_600_000);
let seq = 0;
async function booking(data: Partial<Parameters<typeof db.booking.create>[0]["data"]>) {
  return db.booking.create({
    data: {
      publicRef: `GDPR-${++seq}-${Math.random().toString(36).slice(2, 6)}`,
      type: "PROJECT", serviceId: "lyrics", serviceTitle: "Текст песни", answers: { task: "секрет" },
      name: "Иван Тестов", email: EMAIL, phone: "+37120000000", preferredContact: "EMAIL",
      comment: "личный комментарий", locale: "ru", consentAt: new Date(), consentVersion: "t", ipHash: "abc",
      ...data,
    },
  });
}

beforeEach(async () => {
  await cleanup();
  settingsBackup ??= await db.privacySettings.findUnique({ where: { id: 1 } });
});
afterAll(async () => {
  await cleanup();
  if (settingsBackup) await db.privacySettings.update({ where: { id: 1 }, data: { retentionEnabled: settingsBackup.retentionEnabled, completedMonths: settingsBackup.completedMonths, closedMonths: settingsBackup.closedMonths } });
  else await db.privacySettings.deleteMany({ where: { id: 1 } });
  await db.$disconnect();
});

describe("data requests", () => {
  it("is confirmed only with the emailed token, once, before it expires", async () => {
    expect(await createDataRequest({ email: EMAIL, kind: "DELETE", locale: "lv", startedAt: Date.now() - 10_000 }, "10.1.0.1")).toEqual({ ok: true });
    const mail = await db.outboxMessage.findFirstOrThrow({ where: { recipient: EMAIL, kind: "privacy.verify" } });
    expect(mail.subject).toContain("Apstipriniet"); // Latvian
    const token = /token=([\w-]+)/.exec(mail.body)![1];

    expect(await confirmDataRequest("wrong-token-1234567890")).toEqual({ ok: false, error: "invalid" });
    expect(await confirmDataRequest(token)).toEqual({ ok: true, kind: "DELETE" });
    expect(await confirmDataRequest(token)).toEqual({ ok: false, error: "done" });
    expect((await db.dataRequest.findFirstOrThrow({ where: { email: EMAIL } })).status).toBe("VERIFIED");

    await createDataRequest({ email: EMAIL, kind: "ACCESS", locale: "ru", startedAt: Date.now() - 10_000 }, "10.1.0.1");
    const second = await db.dataRequest.findFirstOrThrow({ where: { email: EMAIL, kind: "ACCESS" } });
    await db.dataRequest.update({ where: { id: second.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const mail2 = await db.outboxMessage.findFirstOrThrow({ where: { recipient: EMAIL, kind: "privacy.verify" }, orderBy: { createdAt: "desc" } });
    expect(await confirmDataRequest(/token=([\w-]+)/.exec(mail2.body)![1])).toEqual({ ok: false, error: "expired" });
  });

  it("rejects bots and does not reveal whether the email is known", async () => {
    expect(await createDataRequest({ email: EMAIL, kind: "ACCESS", locale: "ru", startedAt: Date.now() }, "10.1.0.2")).toEqual({ ok: false, error: "spam" });
    expect(await createDataRequest({ email: "nobody-here@example.com", kind: "ACCESS", locale: "ru", startedAt: Date.now() - 10_000 }, "10.1.0.2")).toEqual({ ok: true });
  });
});

describe("export and anonymization", () => {
  it("export contains the person's bookings but no internal hashes or notes", async () => {
    const b = await booking({ internalNotes: "заметка студии" });
    const data = await exportDataFor(EMAIL);
    expect(data.bookings).toHaveLength(1);
    expect(data.bookings[0]).toMatchObject({ number: b.publicRef, name: "Иван Тестов", phone: "+37120000000" });
    const json = JSON.stringify(data);
    expect(json).not.toContain("заметка студии");
    expect(json).not.toContain("ipHash");
  });

  it("anonymization blanks personal fields and removes emails sent to the person", async () => {
    const b = await booking({});
    await db.outboxMessage.create({ data: { channel: "EMAIL", kind: "booking.created.client", bookingId: b.id, recipient: EMAIL, body: "Иван Тестов" } });
    expect(await anonymizeEmail(EMAIL)).toBe(1);
    const after = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(after).toMatchObject({ name: "—", phone: null, comment: null, ipHash: null, answers: {} });
    expect(after.email).toMatch(/^anonymized-.*@invalid$/);
    expect(after.anonymizedAt).not.toBeNull();
    expect(await db.outboxMessage.count({ where: { bookingId: b.id } })).toBe(0);
    expect((await exportDataFor(EMAIL)).bookings).toHaveLength(0);
  });
});

describe("retention", () => {
  it("does nothing to bookings while disabled; anonymizes only expired ones when enabled", async () => {
    await db.privacySettings.upsert({ where: { id: 1 }, update: { retentionEnabled: false, completedMonths: 24, closedMonths: 6 }, create: { id: 1 } });
    const oldDone = await booking({ status: "COMPLETED", startsAt: yearsAgo(3), endsAt: hourLater(yearsAgo(3)) });
    const oldRejected = await booking({ status: "REJECTED" });
    await db.$executeRaw`UPDATE "Booking" SET "updatedAt" = ${yearsAgo(1)} WHERE id = ${oldRejected.id}`;
    const recentDone = await booking({ status: "COMPLETED", startsAt: yearsAgo(1), endsAt: hourLater(yearsAgo(1)) });
    const fresh = await booking({});
    // Confirmed long ago but never marked as completed: same period as completed ones.
    const oldConfirmed = await booking({ status: "CONFIRMED", startsAt: yearsAgo(4), endsAt: hourLater(yearsAgo(4)) });
    const upcoming = await booking({ status: "CONFIRMED", startsAt: yearsAgo(-1), endsAt: hourLater(yearsAgo(-1)) });

    expect((await runRetention()).anonymized).toBe(0);
    expect((await db.booking.findUniqueOrThrow({ where: { id: oldDone.id } })).anonymizedAt).toBeNull();

    await db.privacySettings.update({ where: { id: 1 }, data: { retentionEnabled: true } });
    const r = await runRetention();
    expect(r.anonymized).toBe(3);
    const state = async (id: string) => (await db.booking.findUniqueOrThrow({ where: { id } })).anonymizedAt !== null;
    expect(await state(oldDone.id)).toBe(true);
    expect(await state(oldRejected.id)).toBe(true);
    expect(await state(recentDone.id)).toBe(false); // 1 year < 24 months
    expect(await state(fresh.id)).toBe(false);
    expect(await state(oldConfirmed.id)).toBe(true);
    expect(await state(upcoming.id)).toBe(false);
  });
});
