import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { TAGS } from "@/lib/server/content";
import { safeEqual } from "@/lib/server/crypto";

/**
 * POST /api/internal/revalidate — refreshes every public page from the database.
 * Called by docker/entrypoint.sh right after start (pages in the image were prerendered without
 * a database). Header `Authorization: Bearer $CRON_SECRET`; disabled if CRON_SECRET is unset.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  for (const tag of Object.values(TAGS)) revalidateTag(tag, { expire: 0 });
  revalidatePath("/[lang]", "layout");
  return NextResponse.json({ ok: true, tags: Object.values(TAGS) });
}
