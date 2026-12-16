"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { after } from "next/server";
import { processOutbox } from "@/lib/server/notify";
import { anonymizeBooking, anonymizeEmail, finishDataRequest, runRetention } from "@/lib/server/privacy";
import type { FormState } from "./actions";

const MANAGERS = ["OWNER", "ADMIN"] as const;

export async function anonymizeRequestAction(form: FormData) {
  const user = await requireUser([...MANAGERS]);
  const id = String(form.get("id") ?? "");
  const r = await db.dataRequest.findUnique({ where: { id } });
  if (!r || r.status !== "VERIFIED") return;
  const n = await anonymizeEmail(r.email);
  await db.auditLog.create({ data: { userId: user.id, action: "privacy.anonymize", entity: "DataRequest", entityId: id, diff: { bookings: n } } });
  refresh();
}

export async function finishRequestAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...MANAGERS]);
  const id = String(form.get("id") ?? "");
  const outcome = form.get("outcome") === "REJECTED" ? "REJECTED" : "COMPLETED";
  const note = String(form.get("note") ?? "").trim().slice(0, 2000) || null;
  if (outcome === "REJECTED" && !note) return { error: "Укажите причину отказа — человек её получит." };
  const ok = await finishDataRequest(id, outcome, note, form.get("notify") === "on");
  if (!ok) return { error: "Запрос уже закрыт или не подтверждён." };
  await db.auditLog.create({ data: { userId: user.id, action: `privacy.${outcome.toLowerCase()}`, entity: "DataRequest", entityId: id } });
  after(() => processOutbox().catch((e) => console.error("[outbox]", e)));
  refresh();
  return { ok: outcome === "COMPLETED" ? "Запрос закрыт как выполненный." : "Запрос отклонён." };
}

export async function saveRetentionAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER"]);
  const v = z
    .object({ completedMonths: z.coerce.number().int().min(1).max(120), closedMonths: z.coerce.number().int().min(1).max(120) })
    .safeParse(Object.fromEntries(form));
  if (!v.success) return { error: "Сроки — целое число месяцев от 1 до 120." };
  const retentionEnabled = form.get("retentionEnabled") === "on";
  await db.privacySettings.upsert({ where: { id: 1 }, update: { ...v.data, retentionEnabled }, create: { id: 1, ...v.data, retentionEnabled } });
  await db.auditLog.create({ data: { userId: user.id, action: "privacy.retention", entity: "PrivacySettings", entityId: "1", diff: { ...v.data, retentionEnabled } } });
  refresh();
  return { ok: retentionEnabled ? "Сохранено. Автоочистка включена." : "Сохранено. Автоочистка выключена." };
}

export async function runRetentionAction(): Promise<FormState> {
  const user = await requireUser(["OWNER"]);
  const r = await runRetention();
  await db.auditLog.create({ data: { userId: user.id, action: "privacy.retention.run", entity: "PrivacySettings", entityId: "1", diff: r } });
  refresh();
  return { ok: r.retentionEnabled ? `Готово. Анонимизировано заявок: ${r.anonymized}.` : "Технические данные очищены. Анонимизация заявок выключена." };
}

export async function anonymizeBookingAction(form: FormData) {
  const user = await requireUser([...MANAGERS]);
  const id = String(form.get("id") ?? "");
  await anonymizeBooking(id);
  await db.auditLog.create({ data: { userId: user.id, action: "booking.anonymize", entity: "Booking", entityId: id } });
  refresh();
}
