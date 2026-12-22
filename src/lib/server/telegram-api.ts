import "server-only";
import { db } from "./db";

/** Minimal Telegram Bot API client. The token stays in the environment and never reaches errors or logs. */

export const telegramToken = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || null;

export class TelegramError extends Error {
  constructor(
    readonly code: number,
    description: string,
  ) {
    super(`Telegram ${code}: ${description.slice(0, 200)}`);
  }
}

export async function telegram<T = unknown>(method: string, payload: Record<string, unknown> = {}): Promise<T> {
  const base = process.env.TELEGRAM_API_URL ?? "https://api.telegram.org";
  const res = await fetch(`${base}/bot${telegramToken()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
  if (!res.ok || !data?.ok) throw new TelegramError(res.status, data?.description ?? "no answer");
  return data.result as T;
}

/** Chat that receives requests and questions (linked in Admin → Integrations). */
export async function telegramOwner(): Promise<string | null> {
  if (!telegramToken()) return null;
  const bot = await db.telegramBot.findUnique({ where: { id: 1 }, select: { ownerChatId: true } });
  return bot?.ownerChatId ?? null;
}
