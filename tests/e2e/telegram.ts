import { expect } from "@playwright/test";

/** Local stand-in for Telegram, started in global-setup. */
export const TELEGRAM_PORT = 2526;
export type TelegramCall = { method: string; payload: Record<string, unknown> };

export const telegramCalls = async () => (await (await fetch(`http://127.0.0.1:${TELEGRAM_PORT}/calls`)).json()) as TelegramCall[];

export async function waitForTelegram(match: (c: TelegramCall) => boolean): Promise<TelegramCall> {
  let found: TelegramCall | undefined;
  await expect.poll(async () => Boolean((found = (await telegramCalls()).findLast(match)))).toBe(true);
  return found!;
}
