import { NextResponse, after } from "next/server";
import { z } from "zod";
import { confirmDataRequest } from "@/lib/server/privacy";
import { processOutbox } from "@/lib/server/notify";
import { readJson, sameOrigin } from "@/lib/server/request";

/** POST /api/privacy-requests/confirm {token} — called by the button on the confirmation page. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = z.object({ token: z.string().min(10).max(200) }).safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  const r = await confirmDataRequest(parsed.data.token);
  if (!r.ok) return NextResponse.json(r, { status: r.error === "done" ? 409 : 400 });
  after(() => processOutbox().catch((e) => console.error("[outbox]", e)));
  return NextResponse.json(r);
}
