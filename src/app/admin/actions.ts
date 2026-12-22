"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { login, logout, requireUser } from "@/lib/server/auth";
import { changeStatus } from "@/lib/server/bookings";
import { db } from "@/lib/server/db";
import { processOutbox, unsentWhere } from "@/lib/server/notify";
import { syncBookingEvent } from "@/lib/server/google-calendar";
import { getSchedule } from "@/lib/server/schedule";
import { zonedToUtc } from "@/domain/availability";
import { BookingStatus } from "@/generated/prisma/enums";

export type FormState = { error?: string; ok?: string; email?: string } | undefined;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Введите email и пароль.", email };
  const res = await login(email, password);
  if (!res.ok) {
    // Email is sent back so the form can keep it (React resets forms after an action).
    return { error: res.error === "locked" ? "Слишком много неудачных попыток. Попробуйте через 15 минут." : "Неверный email или пароль.", email };
  }
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

const statusSchema = z.object({
  id: z.string().min(1),
  to: z.enum(BookingStatus),
  note: z.string().trim().max(2000).optional(),
  notify: z.literal("on").optional(),
  newDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  newTime: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]).optional(),
});

const statusErrors = {
  not_found: "Заявка не найдена.",
  bad_transition: "Такой переход статуса недоступен.",
  slot_taken: "Это время уже занято другой бронью (с учётом перерыва между сессиями). Выберите другое время.",
  blocked: "Это время заблокировано в расписании или занято в Google Календаре. Выберите другое время или снимите блокировку.",
  past_time: "Это время уже прошло. Выберите время в будущем.",
  same_time: "Время не изменилось — укажите новую дату или время.",
  invalid_time: "Некорректные дата или время.",
} as const;

export async function changeStatusAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const parsed = statusSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Проверьте поля формы." };
  const { id, to, note, notify, newDate, newTime } = parsed.data;
  let newStart: string | undefined;
  if (to === "CONFIRMED" && newDate && newTime) newStart = zonedToUtc(newDate, newTime, (await getSchedule()).timezone).toISOString();

  const res = await changeStatus({ bookingId: id, to, byUserId: user.id, note, notifyClient: notify === "on", newStart });
  if (!res.ok) return { error: statusErrors[res.error] };
  after(async () => {
    await processOutbox().catch((e) => console.error("[outbox]", e));
    // Mirror the change in the studio's Google Calendar (no-op when not connected).
    const b = await db.booking.findUnique({ where: { id } });
    if (b) await syncBookingEvent(b, to);
  });
  refresh();
  return { ok: form.get("move") ? "Сессия перенесена." : "Статус обновлён." };
}

export async function saveNotesAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const id = String(form.get("id") ?? "");
  const notes = String(form.get("internalNotes") ?? "").slice(0, 5000);
  await db.booking.update({ where: { id }, data: { internalNotes: notes || null } });
  await db.auditLog.create({ data: { userId: user.id, action: "booking.notes", entity: "Booking", entityId: id } });
  refresh();
  return { ok: "Заметка сохранена." };
}

export async function retryOutboxAction(form: FormData) {
  await requireUser(["OWNER", "ADMIN"]);
  const id = String(form.get("id") ?? "");
  await db.outboxMessage.update({ where: { id }, data: { status: "PENDING", nextAttemptAt: new Date(), attempts: 0 } });
  await processOutbox(5);
  refresh();
}

/** Queues every recent unsent message again — e.g. right after the mailbox has been connected. */
export async function retryAllOutboxAction() {
  await requireUser(["OWNER", "ADMIN"]);
  await db.outboxMessage.updateMany({ where: unsentWhere(), data: { status: "PENDING", nextAttemptAt: new Date(), attempts: 0 } });
  await processOutbox(10);
  // The rest goes out after the response, so the page doesn't wait for a long queue.
  after(() => processOutbox(200).catch((e) => console.error("[outbox]", e)));
  refresh();
}
