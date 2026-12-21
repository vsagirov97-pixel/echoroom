"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { TAGS } from "@/lib/server/content";
import { deleteFile } from "@/lib/server/storage";
import type { FormState } from "./actions";

/**
 * Content changed: expire the tagged data AND every public page built from it, so even pages
 * prerendered per language/slug show the change on the very next visit (no stale first view).
 */
function publish(tag: string) {
  updateTag(tag);
  revalidatePath("/[lang]", "layout");
}

const schema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional(),
  category: z.enum(["VOCAL", "MIXING", "PROCESSING", "ARRANGEMENT", "FULL_CYCLE", "MUSIC"]),
  audioId: z.string().min(1),
  compareAudioId: z.string().optional(),
  coverId: z.string().optional(),
  sortOrder: z.coerce.number().int().min(0).max(100000),
});

const langs = (form: FormData, name: string) => ({
  ru: String(form.get(`${name}.ru`) ?? "").trim(),
  lv: String(form.get(`${name}.lv`) ?? "").trim(),
  en: String(form.get(`${name}.en`) ?? "").trim(),
});

export async function savePortfolioAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const f = parsed.error.issues[0]?.path[0];
    return { error: f === "audioId" ? "Загрузите основной аудиофайл." : f === "title" ? "Укажите название трека." : "Проверьте поля формы." };
  }
  const v = parsed.data;
  const rightsConfirmed = form.get("rightsConfirmed") === "on";
  const wantsPublish = form.get("isPublished") === "on";
  if (wantsPublish && !rightsConfirmed) return { error: "Опубликовать можно только после подтверждения прав на публикацию." };

  // Media must exist and be of the right kind.
  const ids = [v.audioId, v.compareAudioId, v.coverId].filter(Boolean) as string[];
  const media = await db.media.findMany({ where: { id: { in: ids } } });
  const kind = (id?: string) => media.find((m) => m.id === id)?.kind;
  if (kind(v.audioId) !== "AUDIO" || (v.compareAudioId && kind(v.compareAudioId) !== "AUDIO") || (v.coverId && kind(v.coverId) !== "IMAGE")) {
    return { error: "Файл не найден — загрузите его ещё раз." };
  }

  const description = langs(form, "description");
  const data = {
    title: v.title,
    artist: v.artist || null,
    category: v.category,
    description: description.ru || description.lv || description.en ? description : undefined,
    audioId: v.audioId,
    compareAudioId: v.compareAudioId || null,
    coverId: v.coverId || null,
    rightsConfirmed,
    isPublished: wantsPublish && rightsConfirmed,
    sortOrder: v.sortOrder,
  };
  const item = v.id ? await db.portfolioItem.update({ where: { id: v.id }, data }) : await db.portfolioItem.create({ data });
  await db.auditLog.create({ data: { userId: user.id, action: v.id ? "portfolio.update" : "portfolio.create", entity: "PortfolioItem", entityId: item.id, diff: { isPublished: data.isPublished } } });
  await removeOrphanMedia();
  publish(TAGS.portfolio);
  if (!v.id) redirect(`/admin/portfolio/${item.id}?saved=1`);
  return { ok: data.isPublished ? "Сохранено и опубликовано." : "Сохранено. Работа пока не опубликована." };
}

export async function deletePortfolioAction(form: FormData) {
  const user = await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const id = String(form.get("id") ?? "");
  await db.portfolioItem.delete({ where: { id } });
  await db.auditLog.create({ data: { userId: user.id, action: "portfolio.delete", entity: "PortfolioItem", entityId: id } });
  await removeOrphanMedia();
  publish(TAGS.portfolio);
  redirect("/admin/portfolio");
}

/** Files uploaded more than a day ago and not used by any work are deleted (replaced or abandoned uploads). */
async function removeOrphanMedia() {
  const orphans = await db.media.findMany({
    where: { createdAt: { lt: new Date(Date.now() - 86_400_000) }, audioFor: { none: {} }, compareFor: { none: {} }, coverFor: { none: {} }, photoFor: { none: {} }, equipmentFor: { none: {} } },
    take: 50,
  });
  for (const m of orphans) {
    await deleteFile(m.storageKey);
    await db.media.delete({ where: { id: m.id } });
  }
}
