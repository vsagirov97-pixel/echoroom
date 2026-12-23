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

/** For values put into messages sent with parse_mode HTML. */
export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const telegram = <T = unknown>(method: string, payload: Record<string, unknown> = {}) =>
  call<T>(method, { headers: { "content-type": "application/json" }, body: JSON.stringify(keepTimes(payload)) });

/** With files: a payload refers to them as "attach://<name>". */
export function telegramUpload<T = unknown>(method: string, payload: Record<string, unknown>, files: Record<string, Blob>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(payload)) form.append(k, JSON.stringify(v));
  for (const [k, v] of Object.entries(files)) form.append(k, v, `${k}.jpg`);
  return call<T>(method, { body: form });
}

/** "16:00–18:00" stays on one line: Telegram would break it after the dash. */
const keepTimes = (p: Record<string, unknown>) => (typeof p.text === "string" ? { ...p, text: p.text.replace(/(\d\d:\d\d)–(?=\d\d:\d\d)/g, "$1\u2060–\u2060") } : p);

async function call<T>(method: string, init: RequestInit): Promise<T> {
  const base = process.env.TELEGRAM_API_URL ?? "https://api.telegram.org";
  const res = await fetch(`${base}/bot${telegramToken()}/${method}`, {
    method: "POST",
    ...init,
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
