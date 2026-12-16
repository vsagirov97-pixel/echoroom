import { NextResponse } from "next/server";
import { getPublicAvailability } from "@/lib/server/bookings";

/**
 * GET /api/availability?duration=60[&date=YYYY-MM-DD]
 * Free start times only (studio time zone); never reveals who booked what.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const duration = Number(url.searchParams.get("duration") ?? 60);
  const date = url.searchParams.get("date");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "invalid_date" }, { status: 400 });
  const data = await getPublicAvailability(date, duration);
  if (!data) return NextResponse.json({ error: "invalid_duration" }, { status: 400 });
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}
