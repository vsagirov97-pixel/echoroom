/**
 * Google Calendar logic with Google's HTTP API simulated (no network, no real keys).
 * Proves what we send and how we react; the live exchange with Google is NOT covered here.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/server/db";
import { connectWithCode, googleBusy, syncBookingEvent } from "@/lib/server/google-calendar";
import { changeStatus, createBooking, getPublicAvailability } from "@/lib/server/bookings";

process.env.APP_SECRET ??= "integration-test-secret-0123456789abcdef";
process.env.BOOKING_RATE_LIMIT_PER_HOUR = "1000";

type Call = { url: string; method: string; body: string };
let calls: Call[] = [];
let busy: { start: string; end: string }[] = [];
let failing = false;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

function fakeGoogle(input: string | URL | Request, init?: RequestInit) {
  const url = String(input instanceof Request ? input.url : input);
  const method = init?.method ?? "GET";
  calls.push({ url, method, body: typeof init?.body === "string" ? init.body : String(init?.body ?? "") });
  if (failing) return Promise.reject(new Error("network down"));
  if (url.startsWith("https://oauth2.googleapis.com/token")) {
    const idToken = `x.${Buffer.from(JSON.stringify({ email: "studio@example.com" })).toString("base64url")}.y`;
    return Promise.resolve(json({ access_token: "at-123", refresh_token: "rt-secret-value", id_token: idToken }));
  }
  if (url.endsWith("/calendar/v3/freeBusy")) return Promise.resolve(json({ calendars: { primary: { busy } } }));
  if (url.includes("/events") && method === "POST") return Promise.resolve(json({ id: "ev-1" }));
  if (url.includes("/events/") && method === "PATCH") return Promise.resolve(json({ id: "ev-1" }));
  if (url.includes("/events/") && method === "DELETE") return Promise.resolve(new Response(null, { status: 204 }));
  return Promise.resolve(json({ error: "unexpected" }, 404));
}

beforeAll(async () => {
  process.env.GOOGLE_CLIENT_ID = "test-client";
  process.env.GOOGLE_CLIENT_SECRET = "test-secret";
  vi.stubGlobal("fetch", vi.fn(fakeGoogle));
  await db.integration.deleteMany({ where: { id: "google" } });
});
afterEach(async () => {
  calls = [];
  busy = [];
  failing = false;
  await db.integration.updateMany({ where: { id: "google" }, data: { busyCachedAt: null, lastError: null } });
});
afterAll(async () => {
  vi.unstubAllGlobals();
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  await db.integration.deleteMany({ where: { id: "google" } });
  const ids = (await db.booking.findMany({ where: { email: { endsWith: "@example.com" } }, select: { id: true } })).map((b) => b.id);
  await db.outboxMessage.deleteMany({ where: { bookingId: { in: ids } } });
  await db.booking.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

describe("Google Calendar", () => {
  it("stores the refresh token encrypted and remembers the account email", async () => {
    await connectWithCode("auth-code");
    const row = await db.integration.findUniqueOrThrow({ where: { id: "google" } });
    expect(row.refreshTokenEnc).toBeTruthy();
    expect(row.refreshTokenEnc).not.toContain("rt-secret-value");
    expect(row.accountEmail).toBe("studio@example.com");
  });

  it("busy time from the calendar disappears from availability and cannot be booked", async () => {
    const a = await getPublicAvailability(null, 60);
    const day = a!.days[a!.days.length - 2];
    const free = (await getPublicAvailability(day, 60))!.slots;
    busy = [{ start: free[1], end: new Date(new Date(free[1]).getTime() + 3_600_000).toISOString() }];
    await db.integration.update({ where: { id: "google" }, data: { busyCachedAt: null } });

    const after = (await getPublicAvailability(day, 60))!.slots;
    expect(after).not.toContain(free[1]);
    // The 15-min break between sessions applies to calendar events too, so the slot right before is gone as well…
    expect(after).not.toContain(free[0]);
    // …but later times of the day stay free.
    expect(after).toContain(free[free.length - 1]);
    // Only times are requested from Google.
    const fb = calls.find((c) => c.url.endsWith("/freeBusy"))!;
    expect(JSON.parse(fb.body)).toMatchObject({ items: [{ id: "primary" }] });

    const r = await createBooking(
      {
        serviceId: "vocal-solo", locale: "ru", answers: { task: "t", hasBackingTrack: "yes", needsProcessing: "no" },
        slot: { start: free[1], durationMinutes: 60 },
        contact: { name: "Тест", email: "gcal-it@example.com", phone: "", preferredContact: "email", consent: true },
        website: "", startedAt: Date.now() - 60_000,
      },
      "10.2.0.1",
    );
    expect(r).toEqual({ ok: false, error: "slot_unavailable" });
  });

  it("uses the 5-minute cache, but a booking submit checks Google again", async () => {
    const from = new Date(), to = new Date(Date.now() + 86_400_000);
    await googleBusy(from, to);
    await googleBusy(from, to);
    expect(calls.filter((c) => c.url.endsWith("/freeBusy"))).toHaveLength(1);
    await googleBusy(from, to, { fresh: true });
    expect(calls.filter((c) => c.url.endsWith("/freeBusy"))).toHaveLength(2);
  });

  it("if Google is down, booking keeps working and the error is shown to the admin", async () => {
    failing = true;
    const a = await getPublicAvailability(null, 60);
    expect(a!.days.length).toBeGreaterThan(0);
    const row = await db.integration.findUniqueOrThrow({ where: { id: "google" } });
    expect(row.lastError).toContain("network down");
  });

  it("confirmed booking → event with number and service only; cancelled → event removed", async () => {
    const b = await db.booking.create({
      data: {
        publicRef: "GCAL-1", type: "SESSION", serviceId: "vocal-solo", serviceTitle: "Запись сольного вокала", answers: {},
        startsAt: new Date("2030-01-10T10:00:00Z"), endsAt: new Date("2030-01-10T11:00:00Z"),
        name: "Анна Секретова", email: "anna-gcal@example.com", phone: "+37129999999", preferredContact: "PHONE",
        locale: "ru", consentAt: new Date(), consentVersion: "t", status: "CONFIRMED",
      },
    });
    await syncBookingEvent(b, "CONFIRMED");
    const create = calls.find((c) => c.url.includes("/events") && c.method === "POST")!;
    const event = JSON.parse(create.body);
    expect(event.summary).toBe("EchoRoom: Запись сольного вокала (GCAL-1)");
    expect(create.body).not.toMatch(/Анна|Секретова|anna-gcal|29999999/);
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).gcalEventId).toBe("ev-1");

    const moved = await db.booking.update({ where: { id: b.id }, data: { startsAt: new Date("2030-01-10T12:00:00Z"), endsAt: new Date("2030-01-10T13:00:00Z") } });
    await syncBookingEvent(moved, "CONFIRMED");
    expect(calls.some((c) => c.method === "PATCH" && c.url.endsWith("/events/ev-1"))).toBe(true);

    await syncBookingEvent(moved, "CANCELLED");
    expect(calls.some((c) => c.method === "DELETE" && c.url.endsWith("/events/ev-1"))).toBe(true);
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).gcalEventId).toBeNull();
    await db.booking.delete({ where: { id: b.id } });
  });

  it("without keys nothing is called at all", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    expect(await googleBusy(new Date(), new Date(Date.now() + 86_400_000), { fresh: true })).toEqual([]);
    expect(calls).toHaveLength(0);
    process.env.GOOGLE_CLIENT_ID = "test-client";
  });

  it("moving a session: other calendar events block the new time, its own event doesn't", async () => {
    const admin = await db.user.create({ data: { email: "gcal-admin@example.com", name: "G", passwordHash: "x", role: "ADMIN" } });
    const at = (h: string) => new Date(`2030-01-10T${h}:00Z`);
    const b = await db.booking.create({
      data: {
        publicRef: "TEST-GMOVE", type: "SESSION", status: "CONFIRMED", serviceId: "vocal-solo", serviceTitle: "Vocal", answers: {}, name: "X", email: "gmove@example.com",
        preferredContact: "EMAIL", locale: "ru", consentAt: new Date(), consentVersion: "t", holdsSlot: true, startsAt: at("10:00"), endsAt: at("11:00"), gcalEventId: "ev-1",
      },
    });
    const move = (h: string) => changeStatus({ bookingId: b.id, to: "CONFIRMED", byUserId: admin.id, notifyClient: false, newStart: at(h).toISOString() });
    try {
      // Google merges touching events: 10:00–11:00 is ours, 12:00–13:00 is something else.
      busy = [{ start: at("10:00").toISOString(), end: at("11:00").toISOString() }, { start: at("12:00").toISOString(), end: at("13:00").toISOString() }];
      expect(await move("11:30")).toEqual({ ok: false, error: "blocked" });
      expect(await move("10:30")).toEqual({ ok: true });
    } finally {
      await db.booking.delete({ where: { id: b.id } });
      await db.auditLog.deleteMany({ where: { userId: admin.id } });
      await db.user.delete({ where: { id: admin.id } });
    }
  });
});
