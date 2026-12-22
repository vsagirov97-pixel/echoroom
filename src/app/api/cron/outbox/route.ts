import { NextResponse } from "next/server";
import { processOutbox } from "@/lib/server/notify";
import { queueReminders } from "@/lib/server/reminders";
import { safeEqual } from "@/lib/server/crypto";

/**
 * POST /api/cron/outbox — queues reminders about tomorrow's sessions and retries pending notifications. Call every few minutes from a
 * scheduler with header `Authorization: Bearer $CRON_SECRET`. Disabled if CRON_SECRET is unset.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // A failure while preparing reminders must not stop the delivery of other messages.
  const reminders = await queueReminders().catch((e) => {
    console.error("[reminders]", e);
    return 0;
  });
  return NextResponse.json({ ...(await processOutbox(50)), reminders });
}

/** Vercel Cron calls scheduled routes with GET (same Bearer secret). */
export const GET = POST;
