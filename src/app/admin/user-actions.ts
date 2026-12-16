"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { hash, verify } from "@node-rs/argon2";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import type { FormState } from "./actions";

const password = z.string().min(12, "short").max(200);
const role = z.enum(["OWNER", "ADMIN", "EDITOR"]);

/** OWNER only: create an account with a password the owner hands over in person. */
export async function createUserAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser(["OWNER"]);
  const v = z
    .object({ email: z.email().max(200), name: z.string().trim().min(1).max(120), role, password })
    .safeParse(Object.fromEntries(form));
  if (!v.success) {
    const f = v.error.issues[0]?.path[0];
    return { error: f === "password" ? "Пароль — минимум 12 символов." : f === "email" ? "Проверьте email." : "Заполните все поля." };
  }
  const email = v.data.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return { error: "Пользователь с таким email уже есть." };
  const u = await db.user.create({ data: { email, name: v.data.name, role: v.data.role, passwordHash: await hash(v.data.password) } });
  await db.auditLog.create({ data: { userId: me.id, action: "user.create", entity: "User", entityId: u.id, diff: { role: u.role } } });
  refresh();
  return { ok: `Пользователь ${email} создан. Передайте пароль лично, не по почте.` };
}

/** OWNER only: change role / activity / reset password of another user. */
export async function updateUserAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser(["OWNER"]);
  const id = String(form.get("id") ?? "");
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return { error: "Пользователь не найден." };
  const newRole = role.safeParse(form.get("role"));
  if (!newRole.success) return { error: "Неизвестная роль." };
  const isActive = form.get("isActive") === "on";
  const newPassword = String(form.get("newPassword") ?? "");

  // Never leave the studio without an active owner (including demoting or disabling yourself).
  if (target.role === "OWNER" && (newRole.data !== "OWNER" || !isActive)) {
    const owners = await db.user.count({ where: { role: "OWNER", isActive: true, id: { not: id } } });
    if (owners === 0) return { error: "Нельзя убрать последнего активного владельца." };
  }
  if (newPassword && !password.safeParse(newPassword).success) return { error: "Новый пароль — минимум 12 символов." };

  await db.user.update({
    where: { id },
    data: { role: newRole.data, isActive, ...(newPassword ? { passwordHash: await hash(newPassword) } : {}) },
  });
  // Changed access takes effect immediately for other users: their sessions end.
  if (id !== me.id && (!isActive || newPassword || newRole.data !== target.role)) {
    await db.authSession.deleteMany({ where: { userId: id } });
  }
  await db.auditLog.create({
    data: { userId: me.id, action: "user.update", entity: "User", entityId: id, diff: { role: [target.role, newRole.data], isActive: [target.isActive, isActive], passwordReset: Boolean(newPassword) } },
  });
  refresh();
  return { ok: "Сохранено." };
}

/** Any signed-in user: change own password (current password required). Other sessions are signed out. */
export async function changeOwnPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const repeat = String(form.get("repeat") ?? "");
  if (!password.safeParse(next).success) return { error: "Новый пароль — минимум 12 символов." };
  if (next !== repeat) return { error: "Пароли не совпадают." };
  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verify(user.passwordHash, current).catch(() => false))) return { error: "Текущий пароль неверен." };
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hash(next) } });
  const { cookies } = await import("next/headers");
  const { sha256 } = await import("@/lib/server/crypto");
  const token = (await cookies()).get("er_admin")?.value ?? "";
  await db.authSession.deleteMany({ where: { userId: me.id, NOT: { tokenHash: sha256(token) } } });
  await db.auditLog.create({ data: { userId: me.id, action: "user.password", entity: "User", entityId: me.id } });
  return { ok: "Пароль изменён. Другие сеансы завершены." };
}
