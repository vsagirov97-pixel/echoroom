"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { TAGS } from "@/lib/server/content";
import type { FormState } from "./actions";

const CONTENT_ROLES = ["OWNER", "ADMIN", "EDITOR"] as const;

/** Expire tagged data and the public pages built from it (see content-actions.ts). */
function publish(tag: string) {
  updateTag(tag);
  revalidatePath("/[lang]", "layout");
}

const langs = (form: FormData, name: string) => ({
  ru: String(form.get(`${name}.ru`) ?? "").trim().slice(0, 3000),
  lv: String(form.get(`${name}.lv`) ?? "").trim().slice(0, 3000),
  en: String(form.get(`${name}.en`) ?? "").trim().slice(0, 3000),
});

// ——— FAQ ———

export async function saveFaqAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...CONTENT_ROLES]);
  const id = String(form.get("id") ?? "") || null;
  const question = langs(form, "question");
  const answer = langs(form, "answer");
  if (!question.ru || !answer.ru) return { error: "Вопрос и ответ на русском обязательны." };
  // A language with only a question or only an answer would show half an item: refuse it.
  for (const l of ["lv", "en"] as const) {
    if (Boolean(question[l]) !== Boolean(answer[l])) return { error: `Для языка ${l.toUpperCase()} заполните и вопрос, и ответ — или оставьте оба пустыми.` };
  }
  const sortOrder = z.coerce.number().int().min(0).max(100000).catch(0).parse(form.get("sortOrder"));
  const data = { question, answer, sortOrder, isPublished: form.get("isPublished") === "on" };
  const item = id ? await db.faqItem.update({ where: { id }, data }) : await db.faqItem.create({ data });
  await db.auditLog.create({ data: { userId: user.id, action: id ? "faq.update" : "faq.create", entity: "FaqItem", entityId: item.id } });
  publish(TAGS.faq);
  if (!id) redirect(`/admin/faq/${item.id}?saved=1`);
  return { ok: "Сохранено. Изменения уже на сайте." };
}

export async function deleteFaqAction(form: FormData) {
  const user = await requireUser([...CONTENT_ROLES]);
  const id = String(form.get("id") ?? "");
  await db.faqItem.delete({ where: { id } });
  await db.auditLog.create({ data: { userId: user.id, action: "faq.delete", entity: "FaqItem", entityId: id } });
  publish(TAGS.faq);
  redirect("/admin/faq");
}

// ——— Testimonials ———

const reviewSchema = z.object({
  id: z.string().optional(),
  authorName: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(2000),
  language: z.enum(["ru", "lv", "en"]),
  source: z.string().trim().max(200).optional(),
  sortOrder: z.coerce.number().int().min(0).max(100000),
});

export async function saveTestimonialAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...CONTENT_ROLES]);
  const parsed = reviewSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const f = parsed.error.issues[0]?.path[0];
    return { error: f === "authorName" ? "Укажите автора (как он согласился быть подписан)." : f === "text" ? "Введите текст отзыва." : "Проверьте поля формы." };
  }
  const v = parsed.data;
  const consentConfirmed = form.get("consentConfirmed") === "on";
  const wantsPublish = form.get("isPublished") === "on";
  if (wantsPublish && !consentConfirmed) return { error: "Опубликовать отзыв можно только с согласия автора." };
  const data = {
    authorName: v.authorName,
    text: v.text,
    language: v.language,
    source: v.source || null,
    consentConfirmed,
    isPublished: wantsPublish && consentConfirmed,
    sortOrder: v.sortOrder,
  };
  const item = v.id ? await db.testimonial.update({ where: { id: v.id }, data }) : await db.testimonial.create({ data });
  await db.auditLog.create({ data: { userId: user.id, action: v.id ? "testimonial.update" : "testimonial.create", entity: "Testimonial", entityId: item.id, diff: { isPublished: data.isPublished } } });
  publish(TAGS.testimonials);
  if (!v.id) redirect(`/admin/testimonials/${item.id}?saved=1`);
  return { ok: data.isPublished ? "Сохранено и опубликовано." : "Сохранено. Отзыв пока не опубликован." };
}

export async function deleteTestimonialAction(form: FormData) {
  const user = await requireUser([...CONTENT_ROLES]);
  const id = String(form.get("id") ?? "");
  await db.testimonial.delete({ where: { id } });
  await db.auditLog.create({ data: { userId: user.id, action: "testimonial.delete", entity: "Testimonial", entityId: id } });
  publish(TAGS.testimonials);
  redirect("/admin/testimonials");
}
