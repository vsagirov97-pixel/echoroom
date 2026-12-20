import { NextResponse, after } from "next/server";
import { z } from "zod";
import { createDataRequest } from "@/lib/server/privacy";
import { processOutbox } from "@/lib/server/notify";
import { clientIp, readJson, sameOrigin } from "@/lib/server/request";

const schema = z.object({
  email: z.email().max(200),
  kind: z.enum(["ACCESS", "DELETE"]),
  locale: z.enum(["ru", "lv", "en"]),
  startedAt: z.number().int(),
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(4000).optional(),
});

/** POST /api/privacy-requests — same answer whether or not the email is known. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  const r = await createDataRequest(parsed.data, clientIp(req));
  if (!r.ok) return NextResponse.json(r, { status: r.error === "rate_limited" ? 429 : 400 });
  after(() => processOutbox().catch((e) => console.error("[outbox]", e)));
  return NextResponse.json({ ok: true }, { status: 202 });
}
