import { NextResponse, after } from "next/server";
import { createBooking } from "@/lib/server/bookings";
import { processOutbox } from "@/lib/server/notify";
import { clientIp, readJson, sameOrigin } from "@/lib/server/request";

const statusFor = { invalid: 400, spam: 400, unknown_service: 400, rate_limited: 429, slot_unavailable: 409, slot_taken: 409 } as const;

/** POST /api/bookings — create a booking REQUEST. Never confirms anything automatically. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const result = await createBooking(body, clientIp(req));
  if (!result.ok) return NextResponse.json(result, { status: statusFor[result.error] });

  // Deliver notifications after the response is sent; failures are retried by the cron route.
  after(() => processOutbox().catch((e) => console.error("[outbox]", e)));
  return NextResponse.json(result, { status: 201 });
}
