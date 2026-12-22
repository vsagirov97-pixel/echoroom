/** Reminders, password recovery and the Excel export against the real database (…@example.com rows only). */
import { inflateRawSync } from "node:zlib";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hash, verify } from "@node-rs/argon2";
import { db } from "@/lib/server/db";
import { sha256 } from "@/lib/server/crypto";
import { createPasswordReset, resetPassword } from "@/lib/server/password-reset";
import { queueReminders } from "@/lib/server/reminders";
import { xlsx } from "@/lib/server/xlsx";
import { recoverAdmin } from "../../scripts/bootstrap-admin";

process.env.APP_SECRET ??= "integration-test-secret-0123456789abcdef";
process.env.SITE_URL ??= "http://localhost:3000";
const EMAIL = "tools-it@example.com";

function mail(on: boolean) {
  process.env.SMTP_HOST = on ? "127.0.0.1" : "";
  process.env.MAIL_FROM = on ? "studio@example.com" : "";
}

async function cleanup() {
  await db.outboxMessage.deleteMany({ where: { recipient: EMAIL } });
  await db.booking.deleteMany({ where: { email: EMAIL } });
  await db.auditLog.deleteMany({ where: { user: { email: EMAIL } } });
  await db.user.deleteMany({ where: { email: EMAIL } });
  await db.loginAttempt.deleteMany({ where: { email: EMAIL } });
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "reset:" } } });
}
beforeEach(cleanup);
afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

describe("reminders", () => {
  // Far future, so nothing else in the database is due. Riga is UTC+2 in January.
  const now = new Date("2040-01-10T08:00:00Z");
  const booking = (startsAt: string, status: "CONFIRMED" | "NEW" | "CANCELLED" = "CONFIRMED") =>
    db.booking.create({
      data: {
        publicRef: `REM-${Math.random().toString(36).slice(2, 9)}`, type: "SESSION", serviceId: "vocal-backing-track", serviceTitle: "Запись",
        answers: {}, startsAt: new Date(startsAt), endsAt: new Date(new Date(startsAt).getTime() + 3_600_000), status,
        name: "Anna", email: EMAIL, preferredContact: "EMAIL", locale: "lv", consentAt: new Date(), consentVersion: "t",
      },
    });
  const sent = () => db.outboxMessage.findMany({ where: { recipient: EMAIL } });

  it("reminds once about confirmed sessions of tomorrow (Riga date), in the client's language", async () => {
    mail(true);
    const b = await booking("2040-01-11T21:30:00Z"); // 23:30 tomorrow in Riga
    await booking("2040-01-11T22:30:00Z"); // already the day after in Riga
    await booking("2040-01-10T15:00:00Z"); // today
    await booking("2040-01-11T10:00:00Z", "NEW");
    await booking("2040-01-11T10:00:00Z", "CANCELLED");
    expect(await queueReminders(now)).toBe(1);
    expect(await queueReminders(now)).toBe(0);
    const [m] = await sent();
    expect(m).toMatchObject({ bookingId: b.id, kind: "booking.reminder.client" });
    expect(m.subject).toContain("Atgādinājums");
    expect(m.body).toContain("23:30");

    // Moved to another time tomorrow → a new reminder with the new time.
    await db.booking.update({ where: { id: b.id }, data: { startsAt: new Date("2040-01-11T12:00:00Z"), endsAt: new Date("2040-01-11T13:00:00Z") } });
    expect(await queueReminders(now)).toBe(1);
  });

  it("stays quiet at night, right after a confirmation and while email isn't connected", async () => {
    mail(true);
    const b = await booking("2040-01-11T10:00:00Z");
    expect(await queueReminders(new Date("2040-01-10T04:00:00Z"))).toBe(0);
    await db.bookingStatusChange.create({ data: { bookingId: b.id, from: "NEW", to: "CONFIRMED", createdAt: new Date(now.getTime() - 3_600_000) } });
    expect(await queueReminders(now)).toBe(0);
    await db.bookingStatusChange.deleteMany({ where: { bookingId: b.id } });
    mail(false);
    expect(await queueReminders(now)).toBe(0);
    expect(await sent()).toHaveLength(0);
    mail(true);
    expect(await queueReminders(now)).toBe(1);
  });
});

describe("password recovery", () => {
  const user = async () => {
    const u = await db.user.create({ data: { email: EMAIL, name: "T", role: "OWNER", passwordHash: await hash("old-password-123") } });
    await db.authSession.create({ data: { tokenHash: `t-${u.id}`, userId: u.id, expiresAt: new Date(Date.now() + 1e6) } });
    await db.loginAttempt.create({ data: { email: EMAIL, ipHash: "x", success: false } });
    return u;
  };
  const link = (userId: string, token: string, ms: number) => db.passwordReset.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ms) } });

  it("a link works once, not after it expires, and ends all sessions", async () => {
    const u = await user();
    await link(u.id, "expired", -1000);
    expect(await resetPassword("expired", "new-password-123")).toBe(false);
    expect(await resetPassword("unknown", "new-password-123")).toBe(false);
    await link(u.id, "good", 60_000);
    await link(u.id, "other", 60_000);
    const both = await Promise.all([resetPassword("good", "new-password-123"), resetPassword("good", "new-password-456")]);
    expect(both.filter(Boolean)).toHaveLength(1);
    expect(await resetPassword("other", "new-password-789")).toBe(false); // older links die too
    expect(await db.authSession.count({ where: { userId: u.id } })).toBe(0);
    expect(await db.loginAttempt.count({ where: { email: EMAIL, success: false } })).toBe(0);
  });

  it("no link for unknown or disabled accounts, and at most 3 per hour", async () => {
    mail(true);
    expect(await createPasswordReset("nobody-at-all@example.com", "10.9.0.1")).toBeNull();
    const u = await user();
    for (let i = 0; i < 3; i++) expect(await createPasswordReset(EMAIL.toUpperCase(), "10.9.0.1")).toBeTypeOf("function");
    expect(await createPasswordReset(EMAIL, "10.9.0.1")).toBeNull();
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "reset:" } } });
    await db.user.update({ where: { id: u.id }, data: { isActive: false } });
    expect(await createPasswordReset(EMAIL, "10.9.0.1")).toBeNull();
  });

  it("ADMIN_RESET_PASSWORD is applied once and never undoes a later change", async () => {
    const u = await user();
    const valid = async (p: string) => verify((await db.user.findUniqueOrThrow({ where: { id: u.id } })).passwordHash, p);
    process.env.ADMIN_EMAIL = EMAIL;
    process.env.ADMIN_RESET_PASSWORD = "short";
    await recoverAdmin();
    expect(await valid("old-password-123")).toBe(true);
    process.env.ADMIN_RESET_PASSWORD = "from-hosting-123";
    await recoverAdmin();
    expect(await valid("from-hosting-123")).toBe(true);
    expect(await db.authSession.count({ where: { userId: u.id } })).toBe(0);
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hash("changed-in-admin") } });
    await recoverAdmin(); // next deploy, variable forgotten
    expect(await valid("changed-in-admin")).toBe(true);
    delete process.env.ADMIN_RESET_PASSWORD;
  });
});

it("xlsx keeps text as text and drops characters Excel can't read", () => {
  const file = xlsx("Лист", [{ title: "A", width: 10 }], [["=1+1 <b> & \u0000\u0007😀\nстрока"], [null]]);
  const at = file.indexOf("xl/worksheets/sheet1.xml");
  const xml = inflateRawSync(file.subarray(at + 24, at + 24 + file.readUInt32LE(at - 12))).toString("utf8");
  expect(xml).toContain('t="inlineStr"');
  expect(xml).toContain("=1+1 &lt;b&gt; &amp; 😀\nстрока");
  expect(xml).not.toContain("<f>");
});
