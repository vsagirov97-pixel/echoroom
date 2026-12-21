import { NextResponse } from "next/server";
import { runRetention } from "@/lib/server/privacy";
import { safeEqual } from "@/lib/server/crypto";

/** POST /api/cron/retention — daily. Header `Authorization: Bearer $CRON_SECRET`. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await runRetention());
}

/** Vercel Cron calls scheduled routes with GET (same Bearer secret). */
export const GET = POST;
