import { NextResponse } from "next/server";
import { cachedSnapshot } from "@/lib/server/availability-snapshot";
import { getPublicAvailability } from "@/lib/server/bookings";

/**
 * GET /api/availability?duration=60[&date=YYYY-MM-DD]
 * Free start times only (studio time zone); never reveals who booked what.
 *
 * Built to survive a flood of requests: the CDN repeats an answer for 10 s, the rest is computed from
 * a snapshot in memory, and anything but these two parameters is refused before any work, so that random
 * ones can't be used to get around the CDN.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
  const names = [...params.keys()];
  if (names.some((n) => n !== "duration" && n !== "date") || new Set(names).size !== names.length) return bad("invalid_parameters");
  const duration = params.get("duration") ?? "60";
  if (!/^[1-9]\d{1,2}$/.test(duration)) return bad("invalid_duration");
  const date = params.get("date");
  if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("invalid_date");

  const data = await getPublicAvailability(date, Number(duration), await cachedSnapshot());
  if (!data) return bad("invalid_duration");
  return NextResponse.json(data, {
    // Browsers always ask again; only Vercel's own CDN keeps a copy.
    headers: { "cache-control": "no-store", "vercel-cdn-cache-control": "max-age=10" },
  });
}
