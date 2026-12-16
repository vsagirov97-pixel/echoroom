import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { createUserAction, updateUserAction } from "../../user-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Check, Field, SaveButton, Select } from "@/components/admin/Fields";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { fmtDateTime } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Пользователи" };

const roles: [string, string][] = [
  ["OWNER", "Владелец — всё, включая пользователей"],
  ["ADMIN", "Администратор — заявки, цены, контент"],
  ["EDITOR", "Редактор — портфолио, отзывы, FAQ"],
];

async function Content() {
  const me = await requireUser(["OWNER"]);
  const users = await db.user.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageTitle>Пользователи</PageTitle>
      <div className="flex flex-col gap-4">
        {users.map((u) => (
          <Panel key={u.id}>
            <ActionForm action={updateUserAction} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={u.id} />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p>
                  <span className="font-semibold">{u.name}</span> <span className="text-muted">{u.email}</span>
                  {u.id === me.id && <span className="ml-2 text-xs text-subtle">(это вы)</span>}
                </p>
                <p className="text-xs text-subtle">Последний вход: {fmtDateTime(u.lastLoginAt)}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Select label="Роль" name="role" defaultValue={u.role} options={roles} aria-label={`Роль: ${u.email}`} />
                <Field label="Новый пароль (сбросить)" name="newPassword" type="password" autoComplete="new-password" aria-label={`Новый пароль: ${u.email}`} />
                <SaveButton />
              </div>
              <Check name="isActive" defaultChecked={u.isActive} label="Доступ разрешён" aria-label={`Доступ разрешён: ${u.email}`} />
            </ActionForm>
          </Panel>
        ))}
      </div>

      <Panel title="Добавить пользователя" className="mt-10">
        <ActionForm action={createUserAction} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Имя" name="name" required />
            <Field label="Email" name="email" type="email" required autoComplete="off" />
            <Select label="Роль" name="role" defaultValue="EDITOR" options={roles} />
            <Field label="Пароль" name="password" type="password" required minLength={12} autoComplete="new-password" hint="Минимум 12 символов. Передайте лично; человек сможет сменить его в разделе «Мой аккаунт»." />
          </div>
          <div>
            <SaveButton>Создать</SaveButton>
          </div>
        </ActionForm>
      </Panel>
    </>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
