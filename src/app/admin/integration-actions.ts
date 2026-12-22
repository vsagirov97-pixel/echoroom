"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { disconnect, googleBusy } from "@/lib/server/google-calendar";
import { channels, ownerEmail, processOutbox } from "@/lib/server/notify";
import { siteName } from "@/lib/server/site-name";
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
  if (channel === "TELEGRAM" && !channels.telegram()) return { error: "Telegram не настроен." };
  const recipient = channel === "EMAIL" ? (ownerEmail() ?? user.email) : process.env.TELEGRAM_CHAT_ID!;
  const m = await db.outboxMessage.create({
    data: { channel, kind: "test", recipient, subject: `${await siteName()}: тестовое сообщение`, body: "Если вы это читаете, уведомления работают." },
  });
  await processOutbox(5);
  const after = await db.outboxMessage.findUniqueOrThrow({ where: { id: m.id } });
  refresh();
  return after.status === "SENT" ? { ok: `Отправлено на ${recipient}.` } : { error: `Не отправлено: ${after.lastError ?? after.status}` };
}
