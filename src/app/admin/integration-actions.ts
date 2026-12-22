"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { disconnect, googleBusy } from "@/lib/server/google-calendar";
import { channels, ownerEmail, processOutbox } from "@/lib/server/notify";
import { siteName } from "@/lib/server/site-name";
import { TelegramError, telegramOwner } from "@/lib/server/telegram-api";
import { connectBot, disconnectBot, dressBot } from "@/lib/server/telegram-bot";
import type { FormState } from "./actions";

export async function disconnectGoogleAction() {
  const user = await requireUser(["OWNER"]);
  await disconnect();
  await db.auditLog.create({ data: { userId: user.id, action: "google.disconnect", entity: "Integration", entityId: "google" } });
  refresh();
}

export async function testGoogleAction(): Promise<FormState> {
  await requireUser(["OWNER", "ADMIN"]);
  const from = new Date();
  const to = new Date(from.getTime() + 14 * 86_400_000);
  const busy = await googleBusy(from, to, { fresh: true });
  const i = await db.integration.findUnique({ where: { id: "google" } });
  refresh();
  if (i?.lastError) return { error: `Google ответил ошибкой: ${i.lastError}` };
  return { ok: `Связь есть. Занятых интервалов в календаре на 2 недели: ${busy.length}.` };
}

/** Sends a real test message through the configured channel and reports the outcome. */
export async function testChannelAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const channel = form.get("channel") === "TELEGRAM" ? "TELEGRAM" : "EMAIL";
  if (channel === "EMAIL" && !channels.email()) return { error: "Почта не настроена." };
  const recipient = channel === "EMAIL" ? (ownerEmail() ?? user.email) : await telegramOwner();
  if (!recipient) return { error: "Telegram не подключён." };
  const m = await db.outboxMessage.create({
    data: { channel, kind: "test", recipient, subject: `${await siteName()}: тестовое сообщение`, body: "Если вы это читаете, уведомления работают." },
  });
  await processOutbox(5);
  const after = await db.outboxMessage.findUniqueOrThrow({ where: { id: m.id } });
  refresh();
  if (after.status !== "SENT") return { error: `Не отправлено: ${after.lastError ?? after.status}` };
  return { ok: channel === "EMAIL" ? `Отправлено на ${recipient}.` : "Отправлено, проверьте Telegram." };
}

export type ConnectState = { url?: string; error?: string } | undefined;

/** Switches the bot on and returns a one-time link that links the owner's Telegram. */
export async function connectTelegramAction(): Promise<ConnectState> {
  const user = await requireUser(["OWNER"]);
  try {
    const url = await connectBot();
    await db.auditLog.create({ data: { userId: user.id, action: "telegram.connect", entity: "Integration", entityId: "telegram" } });
    return { url };
  } catch (e) {
    console.error("[telegram]", e instanceof Error ? e.message : e);
    if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return { error: "Telegram не принял токен. Скопируйте его в @BotFather ещё раз, вставьте в TELEGRAM_BOT_TOKEN и перезапустите сайт." };
    return { error: `Не получилось включить бота: ${e instanceof TelegramError ? e.message : "нет связи с Telegram"}.` };
  }
}

/** Puts the current name, descriptions and picture on the bot's page in Telegram. */
export async function dressTelegramAction(): Promise<FormState> {
  await requireUser(["OWNER"]);
  try {
    const { picture } = await dressBot();
    return { ok: picture ? "Готово: картинка и описание бота обновлены." : "Описание обновлено, а картинку Telegram не принял." };
  } catch (e) {
    return { error: `Не получилось обновить: ${e instanceof TelegramError ? e.message : "нет связи с Telegram"}.` };
  }
}

export async function disconnectTelegramAction() {
  const user = await requireUser(["OWNER"]);
  await disconnectBot();
  await db.auditLog.create({ data: { userId: user.id, action: "telegram.disconnect", entity: "Integration", entityId: "telegram" } });
  refresh();
}
