"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { createPasswordReset, resetPassword } from "@/lib/server/password-reset";
import type { FormState } from "./actions";

export async function requestResetAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").slice(0, 200);
  if (!email.includes("@")) return { error: "Введите email." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  // All the work happens after the response, so its timing doesn't tell whether the account exists.
  after(async () => {
    try {
      await (await createPasswordReset(email, ip))?.();
    } catch (e) {
      console.error("[password-reset]", e instanceof Error ? e.message : e);
    }
  });
  return { ok: "Если такой пользователь есть, мы отправили на этот адрес ссылку. Она действует 1 час." };
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const next = String(form.get("next") ?? "");
  if (next.length < 12 || next.length > 200) return { error: "Новый пароль: минимум 12 символов." };
  if (next !== String(form.get("repeat") ?? "")) return { error: "Пароли не совпадают." };
  if (!(await resetPassword(String(form.get("token") ?? ""), next))) return { error: "Ссылка уже использована или устарела. Запросите новую." };
  return { ok: "Пароль изменён. Теперь войдите с новым паролем." };
}
