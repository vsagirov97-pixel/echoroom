import { NextResponse } from "next/server";
import { processOutbox } from "@/lib/server/notify";
import { safeEqual } from "@/lib/server/crypto";

/**
 * POST /api/cron/outbox — retries pending notifications. Call every few minutes from a
 * scheduler with header `Authorization: Bearer $CRON_SECRET`. Disabled if CRON_SECRET is unset.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await processOutbox(50));
}

/** Vercel Cron calls scheduled routes with GET (same Bearer secret). */
export const GET = POST;
