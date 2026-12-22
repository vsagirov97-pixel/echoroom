import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/server/crypto";
import { readJson } from "@/lib/server/request";
import { telegramToken } from "@/lib/server/telegram-api";
import { handleUpdate, webhookSecret, type Update } from "@/lib/server/telegram-bot";

/** POST /api/telegram — messages from Telegram. Anything without Telegram's secret header is refused. */
export async function POST(req: Request) {
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!telegramToken() || !process.env.APP_SECRET || !safeEqual(given, webhookSecret())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    await handleUpdate((await readJson(req, 200_000)) as Update);
  } catch (e) {
    // Answer 200 all the same: Telegram would otherwise repeat this message again and again.
    console.error("[telegram]", e instanceof Error ? e.message : e);
  }
  return NextResponse.json({ ok: true });
}
