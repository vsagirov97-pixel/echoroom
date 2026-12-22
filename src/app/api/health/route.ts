import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

/** GET /api/health — for the hosting/uptime monitor: 200 when the app and database answer. */
export async function GET() {
  const started = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up", ms: Date.now() - started }, { headers: { "cache-control": "no-store", "vercel-cdn-cache-control": "max-age=5" } });
  } catch {
    return NextResponse.json({ ok: false, db: "down" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
