/**
 * Integration tests against the real PostgreSQL database (DATABASE_URL).
 * They only create rows with @example.com emails and remove them afterwards.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { changeStatus, createBooking, getPublicAvailability } from "@/lib/server/bookings";
import { releaseExpiredHolds } from "@/lib/server/schedule";
import { rateLimit } from "@/lib/server/rate-limit";

process.env.BOOKING_RATE_LIMIT_PER_HOUR = "1000";
process.env.BOOKING_MAX_PENDING_HOLDS = "1000";
process.env.APP_SECRET ??= "integration-test-secret-0123456789abcdef";

const cleanup = async () => {
  const ids = (await db.booking.findMany({ where: { email: { endsWith: "@example.com" } }, select: { id: true } })).map((b) => b.id);
  await db.outboxMessage.deleteMany({ where: { bookingId: { in: ids } } });
  await db.booking.deleteMany({ where: { id: { in: ids } } });
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "test:" } } });
};

let adminId = "";
beforeAll(async () => {
  await cleanup();
  const u = await db.user.upsert({
    where: { email: "integration-admin@example.com" },
    update: {},
    create: { email: "integration-admin@example.com", name: "Integration", passwordHash: "x", role: "ADMIN" },
  });
  adminId = u.id;
});
afterAll(async () => {
  await cleanup();
  await db.user.deleteMany({ where: { email: "integration-admin@example.com" } });
  await db.$disconnect();
});

/** A free slot near the END of the booking horizon, away from the days the e2e tests use. */
async function freeSlot(fromEnd = 1, duration = 60) {
  const a = await getPublicAvailability(null, duration);
  const day = a!.days[a!.days.length - fromEnd];
  const withSlots = await getPublicAvailability(day, duration);
  return { day, slots: withSlots!.slots };
}

const request = (start: string, over: Record<string, unknown> = {}) => ({
  serviceId: "vocal-solo",
  locale: "lv",
  answers: { task: "Integration test", hasBackingTrack: "yes", needsProcessing: "no" },
  slot: { start, durationMinutes: 60 },
  contact: { name: "Test", email: `it-${Math.random().toString(36).slice(2)}@example.com`, phone: "", preferredContact: "email", consent: true },
  website: "",
  startedAt: Date.now() - 60_000,
  ...over,
});

describe("double booking protection", () => {
  beforeEach(cleanup);

  it("20 simultaneous requests for one slot → exactly one booking", async () => {
    const { slots } = await freeSlot(1);
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => createBooking(request(slots[0]), `10.0.0.${i}`)));
    const ok = results.filter((r) => r.ok);
    expect(ok).toHaveLength(1);
    for (const r of results.filter((r) => !r.ok)) expect(["slot_taken", "slot_unavailable"]).toContain(!r.ok && r.error);
    expect(await db.booking.count({ where: { startsAt: new Date(slots[0]), holdsSlot: true } })).toBe(1);
  });

  it("database rejects overlapping holds even when the app check is bypassed", async () => {
    const start = new Date((await freeSlot(2)).slots[0]);
    const base = {
      type: "SESSION" as const, serviceId: "vocal-solo", serviceTitle: "t", answers: {}, name: "x", preferredContact: "EMAIL" as const,
      locale: "ru", consentAt: new Date(), consentVersion: "t", holdsSlot: true, bufferMinutes: 15,
    };
    await db.booking.create({ data: { ...base, publicRef: "TEST-A", email: "a@example.com", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000) } });
    // Starts inside the buffer after the first session → must fail with 23P01.
    await expect(
      db.booking.create({ data: { ...base, publicRef: "TEST-B", email: "b@example.com", startsAt: new Date(start.getTime() + 3_600_000 + 5 * 60_000), endsAt: new Date(start.getTime() + 2 * 3_600_000) } }),
    ).rejects.toThrow(/23P01|booking_no_overlap|exclusion/i);
    // A booking that does NOT hold the slot (rejected/expired) may overlap.
    await expect(
      db.booking.create({ data: { ...base, holdsSlot: false, publicRef: "TEST-C", email: "c@example.com", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000) } }),
    ).resolves.toBeTruthy();
  });

  it("taken slot disappears from availability; buffer keeps the neighbour slot busy", async () => {
    const { day, slots } = await freeSlot(3);
    const r = await createBooking(request(slots[0]), "10.0.1.1");
    expect(r.ok).toBe(true);
    const after = (await getPublicAvailability(day, 60))!.slots;
    expect(after).not.toContain(slots[0]);
    expect(after).not.toContain(slots[1]); // starts right at the end → inside the 15-min buffer
  });
});

describe("hold expiry and confirmation", () => {
  beforeEach(cleanup);

  it("expired hold frees the slot; confirming later fails if someone else took it", async () => {
    const { slots } = await freeSlot(4);
    const first = await createBooking(request(slots[0]), "10.0.2.1");
    expect(first.ok).toBe(true);
    const b1 = await db.booking.findFirstOrThrow({ where: { publicRef: first.ok ? first.ref : "" } });

    await db.booking.update({ where: { id: b1.id }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
    await releaseExpiredHolds();
    expect((await db.booking.findUniqueOrThrow({ where: { id: b1.id } })).holdsSlot).toBe(false);
    expect(b1.status).toBe("NEW"); // status never changes by itself

    const second = await createBooking(request(slots[0]), "10.0.2.2");
    expect(second.ok).toBe(true);

    const res = await changeStatus({ bookingId: b1.id, to: "CONFIRMED", byUserId: adminId, notifyClient: true });
    expect(res).toEqual({ ok: false, error: "slot_taken" });
    expect((await db.booking.findUniqueOrThrow({ where: { id: b1.id } })).status).toBe("NEW");
  });

  it("a flood of requests can't close a day: above the limit they are accepted without holding the time", async () => {
    process.env.BOOKING_MAX_PENDING_HOLDS = "10"; // → 2 per day
    try {
      const { day, slots } = await freeSlot(3);
      const refs: string[] = [];
      for (const [i, s] of [slots[0], slots[2], slots[4]].entries()) {
        const r = await createBooking(request(s), `10.0.9.${i}`);
        expect(r.ok).toBe(true);
        if (r.ok) refs.push(r.ref);
      }
      const holds = await Promise.all(refs.map(async (publicRef) => (await db.booking.findUniqueOrThrow({ where: { publicRef } })).holdsSlot));
      expect(holds).toEqual([true, true, false]);
      expect((await getPublicAvailability(day, 60))!.slots).toContain(slots[4]);
      // The owner can still confirm it, and then the time is taken.
      const third = await db.booking.findUniqueOrThrow({ where: { publicRef: refs[2] } });
      expect(await changeStatus({ bookingId: third.id, to: "CONFIRMED", byUserId: adminId, notifyClient: false })).toEqual({ ok: true });
      expect((await getPublicAvailability(day, 60))!.slots).not.toContain(slots[4]);
    } finally {
      process.env.BOOKING_MAX_PENDING_HOLDS = "1000";
    }
  });

  it("confirm → client email in the booking's language; history and audit written", async () => {
    const { slots } = await freeSlot(5);
    const r = await createBooking(request(slots[0]), "10.0.3.1");
    const b = await db.booking.findFirstOrThrow({ where: { publicRef: r.ok ? r.ref : "" } });
    expect(await changeStatus({ bookingId: b.id, to: "CONFIRMED", byUserId: adminId, notifyClient: true, note: "Ждём вас" })).toEqual({ ok: true });

    const updated = await db.booking.findUniqueOrThrow({ where: { id: b.id }, include: { statusChanges: true } });
    expect(updated.status).toBe("CONFIRMED");
    expect(updated.holdsSlot).toBe(true);
    expect(updated.statusChanges.map((c) => c.to)).toEqual(expect.arrayContaining(["NEW", "CONFIRMED"]));
    const mail = await db.outboxMessage.findFirstOrThrow({ where: { bookingId: b.id, kind: "booking.confirmed.client" } });
    expect(mail.subject).toContain("apstiprināts"); // Latvian request → Latvian email
    expect(mail.body).toContain("Ждём вас");

    expect(await changeStatus({ bookingId: b.id, to: "NEW", byUserId: adminId, notifyClient: false })).toEqual({ ok: false, error: "bad_transition" });
    expect(await changeStatus({ bookingId: b.id, to: "CANCELLED", byUserId: adminId, notifyClient: false })).toEqual({ ok: true });
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).holdsSlot).toBe(false); // slot released
  });

  it("reschedule on confirm checks overlaps too", async () => {
    const { slots } = await freeSlot(6);
    const a = await createBooking(request(slots[0]), "10.0.4.1");
    const b = await createBooking(request(slots[2]), "10.0.4.2");
    expect(a.ok && b.ok).toBe(true);
    const bRow = await db.booking.findFirstOrThrow({ where: { publicRef: b.ok ? b.ref : "" } });
    const res = await changeStatus({ bookingId: bRow.id, to: "CONFIRMED", byUserId: adminId, notifyClient: false, newStart: slots[0] });
    expect(res).toEqual({ ok: false, error: "slot_taken" });
  });
});

describe("moving a confirmed session", () => {
  beforeEach(cleanup);
  const confirmed = async (start: string) => {
    const r = await createBooking(request(start), "10.0.8.1");
    const b = await db.booking.findFirstOrThrow({ where: { publicRef: r.ok ? r.ref : "" } });
    expect(await changeStatus({ bookingId: b.id, to: "CONFIRMED", byUserId: adminId, notifyClient: false })).toEqual({ ok: true });
    return b;
  };
  const move = (id: string, newStart: string) => changeStatus({ bookingId: id, to: "CONFIRMED", byUserId: adminId, notifyClient: true, newStart });

  it("moves the session, keeps its length, frees the old time, mails the client", async () => {
    const { slots } = await freeSlot(8);
    const b = await confirmed(slots[0]);
    const target = slots[slots.length - 1];
    expect(await move(b.id, target)).toEqual({ ok: true });
    const after = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(after).toMatchObject({ status: "CONFIRMED", holdsSlot: true, startsAt: new Date(target) });
    expect(after.endsAt!.getTime() - after.startsAt!.getTime()).toBe(3_600_000);
    expect((await createBooking(request(slots[0]), "10.0.8.2")).ok).toBe(true);
    const mail = await db.outboxMessage.findFirstOrThrow({ where: { bookingId: b.id, kind: "booking.rescheduled.client" } });
    expect(mail.subject).toContain("jauns laiks");
  });

  it("refuses the same time, the past, someone else's time and blocked time", async () => {
    const { slots } = await freeSlot(9);
    const b = await confirmed(slots[0]);
    expect(await move(b.id, slots[0])).toEqual({ ok: false, error: "same_time" });
    expect(await move(b.id, new Date(Date.now() - 3_600_000).toISOString())).toEqual({ ok: false, error: "past_time" });
    expect(await move(b.id, "nonsense")).toEqual({ ok: false, error: "invalid_time" });
    const last = slots[slots.length - 1];
    expect((await createBooking(request(last), "10.0.8.3")).ok).toBe(true);
    expect(await move(b.id, last)).toEqual({ ok: false, error: "slot_taken" });
    const start = new Date(slots[2]);
    const block = await db.blockedPeriod.create({ data: { startsAt: start, endsAt: new Date(start.getTime() + 1_800_000), reason: "test" } });
    try {
      expect(await move(b.id, slots[2])).toEqual({ ok: false, error: "blocked" });
    } finally {
      await db.blockedPeriod.delete({ where: { id: block.id } });
    }
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).startsAt).toEqual(new Date(slots[0]));
  });

  it("two admins confirming at once → one confirmation, one email", async () => {
    const { slots } = await freeSlot(10);
    const r = await createBooking(request(slots[0]), "10.0.8.4");
    const b = await db.booking.findFirstOrThrow({ where: { publicRef: r.ok ? r.ref : "" } });
    const results = await Promise.all([1, 2].map(() => changeStatus({ bookingId: b.id, to: "CONFIRMED", byUserId: adminId, notifyClient: true, newStart: slots[0] })));
    expect(results.filter((x) => x.ok)).toHaveLength(1);
    expect(await db.outboxMessage.count({ where: { bookingId: b.id, kind: "booking.confirmed.client" } })).toBe(1);
  });
});

describe("request validation and anti-spam", () => {
  beforeEach(cleanup);

  it("rejects bots: instant submit, filled honeypot", async () => {
    const { slots } = await freeSlot(7);
    expect(await createBooking(request(slots[0], { startedAt: Date.now() }), "10.0.5.1")).toEqual({ ok: false, error: "spam" });
    expect(await createBooking(request(slots[0], { website: "http://spam" }), "10.0.5.1")).toEqual({ ok: false, error: "spam" });
  });

  it("rejects missing consent, unknown service, wrong form for the service, slot outside opening hours", async () => {
    const { day, slots } = await freeSlot(7);
    const noConsent = request(slots[0]);
    (noConsent.contact as Record<string, unknown>).consent = false;
    expect(await createBooking(noConsent, "10.0.6.1")).toMatchObject({ ok: false, error: "invalid" });
    expect(await createBooking(request(slots[0], { serviceId: "nope" }), "10.0.6.1")).toEqual({ ok: false, error: "unknown_service" });
    expect(await createBooking(request(slots[0], { serviceId: "mastering" }), "10.0.6.1")).toMatchObject({ ok: false, error: "invalid" });
    expect(await createBooking(request(`${day}T02:00:00.000Z`), "10.0.6.1")).toEqual({ ok: false, error: "slot_unavailable" });
  });

  it("project requests need no slot and are stored without holding time", async () => {
    const r = await createBooking(
      request("", { serviceId: "full-production", slot: undefined, answers: { task: "Песня под ключ", stages: [0, 3, 9] } }),
      "10.0.7.1",
    );
    expect(r.ok).toBe(true);
    const b = await db.booking.findFirstOrThrow({ where: { publicRef: r.ok ? r.ref : "" } });
    expect(b).toMatchObject({ type: "PROJECT", startsAt: null, holdsSlot: false });
  });

  it("rate limit counts per key and window", async () => {
    const key = `test:${Math.random()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(key, 3, 60));
    expect(results).toEqual([true, true, true, false]);
  });
});
