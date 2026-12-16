"use server";

import { refresh, revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { TAGS } from "@/lib/server/content";
import type { FormState } from "./actions";

const ROLES = ["OWNER", "ADMIN", "EDITOR"] as const;

function publish() {
  updateTag(TAGS.about);
  revalidatePath("/[lang]", "layout");
  refresh();
}

const langs = (form: FormData, name: string) => ({
  ru: String(form.get(`${name}.ru`) ?? "").trim().slice(0, 300),
  lv: String(form.get(`${name}.lv`) ?? "").trim().slice(0, 300),
  en: String(form.get(`${name}.en`) ?? "").trim().slice(0, 300),
});
const order = (form: FormData) => z.coerce.number().int().min(0).max(100000).catch(0).parse(form.get("sortOrder"));

// ——— Photos ———

export async function addPhotoAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...ROLES]);
  const mediaId = String(form.get("mediaId") ?? "");
  const media = mediaId ? await db.media.findUnique({ where: { id: mediaId } }) : null;
  if (!media || media.kind !== "IMAGE") return { error: "Сначала загрузите фото." };
  const alt = langs(form, "alt");
  if (!alt.ru) return { error: "Опишите, что на фото (по-русски обязательно) — для незрячих посетителей и поисковиков." };
  const photo = await db.studioPhoto.create({ data: { mediaId, alt, sortOrder: order(form) } });
  await db.auditLog.create({ data: { userId: user.id, action: "photo.create", entity: "StudioPhoto", entityId: photo.id } });
  publish();
  return { ok: "Фото добавлено и опубликовано." };
}

export async function updatePhotoAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  const alt = langs(form, "alt");
  if (!alt.ru) return { error: "Описание по-русски обязательно." };
  await db.studioPhoto.update({ where: { id }, data: { alt, sortOrder: order(form), isPublished: form.get("isPublished") === "on" } });
  await db.auditLog.create({ data: { userId: user.id, action: "photo.update", entity: "StudioPhoto", entityId: id } });
  publish();
  return { ok: "Сохранено." };
}

export async function deletePhotoAction(form: FormData) {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  const photo = await db.studioPhoto.delete({ where: { id } });
  await db.auditLog.create({ data: { userId: user.id, action: "photo.delete", entity: "StudioPhoto", entityId: id } });
  // The file itself is removed with other unused uploads (see portfolio-actions removeOrphanMedia).
  void photo;
  publish();
}

// ——— Equipment ———

export async function saveEquipmentGroupAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "") || null;
  const title = langs(form, "title");
  if (!title.ru) return { error: "Название группы по-русски обязательно, например «Микрофоны»." };
  const items = String(form.get("items") ?? "")
    .split("\n")
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 100);
  const sortOrder = order(form);
  await db.$transaction(async (tx) => {
    const group = id ? await tx.equipmentGroup.update({ where: { id }, data: { title, sortOrder } }) : await tx.equipmentGroup.create({ data: { title, sortOrder } });
    await tx.equipmentItem.deleteMany({ where: { groupId: group.id } });
    await tx.equipmentItem.createMany({ data: items.map((name, i) => ({ groupId: group.id, name, sortOrder: i })) });
    await tx.auditLog.create({ data: { userId: user.id, action: id ? "equipment.update" : "equipment.create", entity: "EquipmentGroup", entityId: group.id } });
  });
  publish();
  return { ok: id ? "Сохранено." : "Группа добавлена." };
}

export async function deleteEquipmentGroupAction(form: FormData) {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  await db.equipmentGroup.delete({ where: { id } });
  await db.auditLog.create({ data: { userId: user.id, action: "equipment.delete", entity: "EquipmentGroup", entityId: id } });
  publish();
}
