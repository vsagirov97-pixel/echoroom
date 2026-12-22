import "server-only";
import { siteUrl } from "./site-url";
import { siteName } from "./site-name";
import type { Interval } from "@/domain/availability";
import { db } from "./db";
import { decrypt, encrypt } from "./crypto";

/**
 * Google Calendar via its REST API (no SDK).
 * - Reads only free/busy TIMES of the studio calendar — never titles, guests or descriptions.
 * - Writes an event for a confirmed booking with the booking number and service only,
 *   no client personal data.
 * Configured by GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET; connected by the owner in Admin → Integrations.
 * Fail-open: if Google is unreachable, bookings keep working (every request is confirmed by hand anyway)
 * and the error is shown in the admin panel.
 */

const ID = "google";
const SCOPES = ["https://www.googleapis.com/auth/calendar.freebusy", "https://www.googleapis.com/auth/calendar.events", "openid", "email"];
const BUSY_TTL_MS = 5 * 60_000;
const TIMEOUT = 10_000;

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri() {
  return `${siteUrl()}/api/admin/google/callback`;
}

export function authUrl(state: string) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function getIntegration() {
  return db.integration.findUnique({ where: { id: ID } });
}

export async function isConnected() {
  const i = await getIntegration();
  return Boolean(googleConfigured() && i?.refreshTokenEnc);
}

async function recordError(e: unknown) {
  const msg = String(e instanceof Error ? e.message : e).slice(0, 500);
  console.error("[google-calendar]", msg);
  await db.integration.update({ where: { id: ID }, data: { lastError: msg, lastErrorAt: new Date() } }).catch(() => undefined);
}

async function googleFetch(url: string, init: RequestInit & { token?: string } = {}) {
  const { token, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: { ...(rest.headers ?? {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok && res.status !== 204 && res.status !== 410) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

/** Exchanges the OAuth code from the callback and stores the refresh token encrypted. */
export async function connectWithCode(code: string) {
  const res = await googleFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const t = (await res.json()) as { refresh_token?: string; id_token?: string };
  if (!t.refresh_token) throw new Error("Google did not return a refresh token");
  // The id_token payload holds the account email (for display only).
  let email: string | null = null;
  try {
    email = JSON.parse(Buffer.from(t.id_token!.split(".")[1], "base64url").toString("utf8")).email ?? null;
  } catch {
    email = null;
  }
  await db.integration.upsert({
    where: { id: ID },
    update: { refreshTokenEnc: encrypt(t.refresh_token), accountEmail: email, connectedAt: new Date(), lastError: null, busyCache: undefined, busyCachedAt: null },
    create: { id: ID, refreshTokenEnc: encrypt(t.refresh_token), accountEmail: email, connectedAt: new Date() },
  });
}

export async function disconnect() {
  const i = await getIntegration();
  if (i?.refreshTokenEnc) {
    // Revoke at Google too; ignore failures (the token is deleted locally either way).
    await googleFetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decrypt(i.refreshTokenEnc))}`, { method: "POST" }).catch(() => undefined);
  }
  await db.integration.upsert({
    where: { id: ID },
    update: { refreshTokenEnc: null, accountEmail: null, connectedAt: null, busyCachedAt: null, lastError: null },
    create: { id: ID },
  });
}

async function accessToken(refreshTokenEnc: string) {
  const res = await googleFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: decrypt(refreshTokenEnc),
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      grant_type: "refresh_token",
    }),
  });
  return ((await res.json()) as { access_token: string }).access_token;
}

/**
 * Busy intervals from the studio calendar between two instants. Cached for 5 minutes per range;
 * a booking submit passes `fresh` to re-check right before inserting.
 */
export async function googleBusy(from: Date, to: Date, opts: { fresh?: boolean } = {}): Promise<Interval[]> {
  if (!googleConfigured()) return [];
  const i = await getIntegration();
  if (!i?.refreshTokenEnc) return [];
  const cacheOk =
    !opts.fresh && i.busyCachedAt && Date.now() - i.busyCachedAt.getTime() < BUSY_TTL_MS && i.busyCacheFrom! <= from && i.busyCacheTo! >= to;
  if (cacheOk) return ((i.busyCache as { start: string; end: string }[]) ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
  try {
    const token = await accessToken(i.refreshTokenEnc);
    const res = await googleFetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      token,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: i.calendarId }] }),
    });
    const data = (await res.json()) as { calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }> };
    const cal = data.calendars?.[i.calendarId];
    if (cal?.errors?.length) throw new Error(`freeBusy: ${JSON.stringify(cal.errors).slice(0, 200)}`);
    const busy = (cal?.busy ?? []).map((b) => ({ start: b.start, end: b.end }));
    await db.integration.update({
      where: { id: ID },
      data: { busyCache: busy, busyCacheFrom: from, busyCacheTo: to, busyCachedAt: new Date(), lastError: null },
    });
    return busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
  } catch (e) {
    await recordError(e);
    return [];
  }
}

type EventBooking = { id: string; publicRef: string; serviceTitle: string; startsAt: Date | null; endsAt: Date | null; gcalEventId: string | null };

/** Creates / moves / removes the calendar event for a booking after its status changed. */
export async function syncBookingEvent(b: EventBooking, status: string) {
  if (!googleConfigured()) return;
  const i = await getIntegration();
  if (!i?.refreshTokenEnc || !b.startsAt || !b.endsAt) return;
  try {
    const token = await accessToken(i.refreshTokenEnc);
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(i.calendarId)}/events`;
    if (status === "CONFIRMED") {
      // Booking number and service only — no client name, phone or email in someone's calendar.
      const site = await siteName();
      const body = JSON.stringify({
        summary: `${site}: ${b.serviceTitle} (${b.publicRef})`,
        description: `Бронь ${b.publicRef}. Детали — в админке ${site}.`,
        start: { dateTime: b.startsAt.toISOString() },
        end: { dateTime: b.endsAt.toISOString() },
      });
      const res = b.gcalEventId
        ? await googleFetch(`${base}/${encodeURIComponent(b.gcalEventId)}`, { method: "PATCH", token, headers: { "content-type": "application/json" }, body })
        : await googleFetch(base, { method: "POST", token, headers: { "content-type": "application/json" }, body });
      const ev = (await res.json()) as { id: string };
      await db.booking.update({ where: { id: b.id }, data: { gcalEventId: ev.id } });
    } else if (b.gcalEventId && (status === "CANCELLED" || status === "REJECTED")) {
      await googleFetch(`${base}/${encodeURIComponent(b.gcalEventId)}`, { method: "DELETE", token });
      await db.booking.update({ where: { id: b.id }, data: { gcalEventId: null } });
    }
    // Our own events show up in free/busy too, which is fine: the booking already holds that slot.
    await db.integration.update({ where: { id: ID }, data: { busyCachedAt: null } });
  } catch (e) {
    await recordError(e);
  }
}
