"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { forgetSnapshot } from "@/lib/server/availability-snapshot";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { TAGS } from "@/lib/server/content";
import { categories } from "@/content/services";
import type { FormState } from "./actions";

/**
 * Content changed: expire the tagged data AND every public page built from it, so even pages
 * prerendered per language/slug show the change on the very next visit (no stale first view).
 */
function publish(tag: string) {
  updateTag(tag);
  revalidatePath("/[lang]", "layout");
}

const text = (max: number) => z.string().trim().max(max);
const opt = (max: number) => text(max).transform((v) => v || null);

/** Reads name.ru / name.lv / name.en from a form. */
function langs(form: FormData, name: string) {
  return { ru: String(form.get(`${name}.ru`) ?? "").trim(), lv: String(form.get(`${name}.lv`) ?? "").trim(), en: String(form.get(`${name}.en`) ?? "").trim() };
}
const filled = (l: { ru: string; lv: string; en: string }) => Boolean(l.ru || l.lv || l.en);

async function audit(userId: string, action: string, entity: string, entityId: string, diff?: object) {
  await db.auditLog.create({ data: { userId, action, entity, entityId, diff: diff ?? undefined } });
}

// ——— Services & prices ———

const serviceSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{2,64}$/, "id"),
    categoryId: z.enum(categories.map((c) => c.id) as [string, ...string[]]),
    priceType: z.enum(["FIXED", "FROM", "INDIVIDUAL"]),
    priceEuro: z.string().trim().max(12),
    priceUnit: z.enum(["", "HOUR", "PROJECT", "TRACK"]),
    bookingMode: z.enum(["CALENDAR", "ORDER", "PROJECT"]),
    sortOrder: z.coerce.number().int().min(0).max(100000),
  })
  .superRefine((v, ctx) => {
    if (v.priceType !== "INDIVIDUAL" && !/^\d{1,6}([.,]\d{1,2})?$/.test(v.priceEuro)) ctx.addIssue({ code: "custom", path: ["priceEuro"], message: "price" });
  });

export async function saveServiceAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const isNew = form.get("isNew") === "1";
  const parsed = serviceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const f = parsed.error.issues[0]?.path[0];
    return { error: f === "id" ? "Идентификатор: 2–64 символа, латиница в нижнем регистре, цифры и дефис." : f === "priceEuro" ? "Укажите цену числом, например 30 или 49,50." : "Проверьте поля формы." };
  }
  const v = parsed.data;
  const title = langs(form, "title");
  if (!title.ru) return { error: "Название на русском обязательно." };
  const includes = (["ru", "lv", "en"] as const).map((l) => String(form.get(`includes.${l}`) ?? "").split("\n").map((s) => s.trim()));
  const rows = Math.max(...includes.map((x) => x.filter(Boolean).length));
  const includesList = Array.from({ length: rows }, (_, i) => ({ ru: includes[0][i] ?? "", lv: includes[1][i] ?? "", en: includes[2][i] ?? "" })).filter(filled);

  const amount = v.priceType === "INDIVIDUAL" ? null : Math.round(Number(v.priceEuro.replace(",", ".")) * 100);
  const data = {
    categoryId: v.categoryId,
    title,
    description: langs(form, "description"),
    includes: includesList,
    duration: langs(form, "duration"),
    priceType: v.priceType,
    priceAmount: amount,
    priceUnit: v.priceType === "INDIVIDUAL" || !v.priceUnit ? null : v.priceUnit,
    priceDraft: form.get("priceDraft") === "on",
    bookingMode: v.bookingMode,
    popular: form.get("popular") === "on",
    isActive: form.get("isActive") === "on",
    sortOrder: v.sortOrder,
  } as const;

  if (isNew) {
    if (await db.service.findUnique({ where: { id: v.id } })) return { error: "Услуга с таким идентификатором уже есть." };
    await db.service.create({ data: { id: v.id, ...data } });
  } else {
    const before = await db.service.findUnique({ where: { id: v.id } });
    if (!before) return { error: "Услуга не найдена." };
    await db.service.update({ where: { id: v.id }, data });
    await audit(user.id, "service.update", "Service", v.id, {
      price: { from: [before.priceType, before.priceAmount, before.priceDraft], to: [data.priceType, data.priceAmount, data.priceDraft] },
      isActive: { from: before.isActive, to: data.isActive },
    });
  }
  publish(TAGS.services);
  if (isNew) {
    await audit(user.id, "service.create", "Service", v.id);
    redirect(`/admin/services/${v.id}?saved=1`);
  }
  return { ok: "Сохранено. Изменения уже на сайте." };
}

// ——— Site settings ———

const settingsSchema = z.object({
  siteName: text(60).min(1),
  phone: opt(30).refine((v) => !v || /^\+?[0-9 ()-]{6,20}$/.test(v), "phone"),
  email: opt(200).refine((v) => !v || z.email().safeParse(v).success, "email"),
  telegram: opt(40).transform((v) => v?.replace(/^@/, "") ?? null).refine((v) => !v || /^[A-Za-z0-9_]{4,32}$/.test(v), "telegram"),
  whatsapp: opt(20).transform((v) => v?.replace(/\D/g, "") || null),
  instagram: opt(40).transform((v) => v?.replace(/^@/, "") ?? null).refine((v) => !v || /^[A-Za-z0-9_.]{1,30}$/.test(v), "instagram"),
  geoLat: opt(20).refine((v) => !v || (Number(v) >= -90 && Number(v) <= 90), "geo"),
  geoLng: opt(20).refine((v) => !v || (Number(v) >= -180 && Number(v) <= 180), "geo"),
});

const settingsErrors: Record<string, string> = {
  siteName: "Укажите название студии.",
  phone: "Телефон: цифры, пробелы и +, например +371 20000000.",
  email: "Проверьте email.",
  telegram: "Telegram: имя пользователя без @ (латиница, цифры, _).",
  instagram: "Instagram: имя пользователя без @.",
  geoLat: "Широта — число от -90 до 90.",
  geoLng: "Долгота — число от -180 до 180.",
};

export async function saveSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: settingsErrors[String(parsed.error.issues[0]?.path[0])] ?? "Проверьте поля формы." };
  const v = parsed.data;
  const address = langs(form, "address");
  const openingHours = langs(form, "openingHours");
  const data = {
    siteName: v.siteName,
    phone: v.phone,
    email: v.email,
    telegram: v.telegram,
    whatsapp: v.whatsapp,
    instagram: v.instagram,
    address: filled(address) ? address : undefined,
    openingHours: filled(openingHours) ? openingHours : undefined,
    geoLat: v.geoLat ? Number(v.geoLat) : null,
    geoLng: v.geoLng ? Number(v.geoLng) : null,
  };
  await db.$transaction([
    db.siteSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } }),
    // Json columns: an empty value must clear the field (Prisma needs DbNull for that).
    ...(filled(address) ? [] : [db.$executeRaw`UPDATE "SiteSettings" SET "address" = NULL WHERE "id" = 1`]),
    ...(filled(openingHours) ? [] : [db.$executeRaw`UPDATE "SiteSettings" SET "openingHours" = NULL WHERE "id" = 1`]),
  ]);
  await audit(user.id, "settings.update", "SiteSettings", "1");
  publish(TAGS.settings);
  return { ok: "Сохранено. Изменения уже на сайте." };
}

// ——— Schedule ———

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export async function saveScheduleAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const weeklyHours: Record<string, { start: string; end: string }[]> = {};
  for (const d of DAYS) {
    if (form.get(`${d}.open`) !== "on") {
      weeklyHours[d] = [];
      continue;
    }
    const start = time.safeParse(form.get(`${d}.start`));
    const end = time.safeParse(form.get(`${d}.end`));
    if (!start.success || !end.success || end.data <= start.data) return { error: "Проверьте часы работы: конец должен быть позже начала." };
    weeklyHours[d] = [{ start: start.data, end: end.data }];
  }
  const nums = z
    .object({
      slotStepMinutes: z.coerce.number().int().refine((n) => [15, 30, 60].includes(n)),
      bufferMinutes: z.coerce.number().int().min(0).max(120),
      minNoticeHours: z.coerce.number().int().min(0).max(336),
      maxAdvanceDays: z.coerce.number().int().min(1).max(365),
      pendingHoldHours: z.coerce.number().int().min(1).max(168),
    })
    .safeParse(Object.fromEntries(form));
  if (!nums.success) return { error: "Проверьте числовые настройки." };
  const allowedDurations = form.getAll("durations").map(Number).filter((n) => [30, 60, 90, 120, 180, 240].includes(n)).sort((a, b) => a - b);
  if (!allowedDurations.length) return { error: "Выберите хотя бы одну длительность сессии." };

  await db.scheduleSettings.upsert({
    where: { id: 1 },
    update: { weeklyHours, allowedDurations, ...nums.data, confirmedByOwner: true },
    create: { id: 1, weeklyHours, allowedDurations, ...nums.data, confirmedByOwner: true },
  });
  forgetSnapshot();
  await audit(user.id, "schedule.update", "ScheduleSettings", "1", { weeklyHours, allowedDurations, ...nums.data });
  refresh();
  return { ok: "Расписание сохранено. Свободное время на сайте пересчитано." };
}

export async function addBlockAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const { zonedToUtc } = await import("@/domain/availability");
  const v = z
    .object({
      fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      fromTime: z.union([z.literal(""), time]),
      toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      toTime: z.union([z.literal(""), time]),
      reason: text(200),
    })
    .safeParse(Object.fromEntries(form));
  if (!v.success) return { error: "Укажите даты начала и конца." };
  const tz = (await db.scheduleSettings.findUnique({ where: { id: 1 } }))?.timezone ?? "Europe/Riga";
  const startsAt = zonedToUtc(v.data.fromDate, v.data.fromTime || "00:00", tz);
  // Without an end time the whole end day is blocked.
  const endsAt = v.data.toTime ? zonedToUtc(v.data.toDate, v.data.toTime, tz) : new Date(zonedToUtc(v.data.toDate, "00:00", tz).getTime() + 86_400_000);
  if (endsAt <= startsAt) return { error: "Конец блокировки должен быть позже начала." };
  const b = await db.blockedPeriod.create({ data: { startsAt, endsAt, reason: v.data.reason || null } });
  forgetSnapshot();
  await audit(user.id, "block.create", "BlockedPeriod", b.id);
  refresh();
  return { ok: "Время заблокировано." };
}

export async function deleteBlockAction(form: FormData) {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const id = String(form.get("id") ?? "");
  await db.blockedPeriod.deleteMany({ where: { id, source: "MANUAL" } });
  forgetSnapshot();
  await audit(user.id, "block.delete", "BlockedPeriod", id);
  refresh();
}
