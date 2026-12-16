import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { changeOwnPasswordAction } from "../../user-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Field, SaveButton } from "@/components/admin/Fields";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Мой аккаунт" };

const roleName = { OWNER: "владелец", ADMIN: "администратор", EDITOR: "редактор" } as const;

async function Content() {
  const me = await requireUser();
  return (
    <>
      <PageTitle>Мой аккаунт</PageTitle>
      <p className="mb-6 text-muted">
        {me.name} · {me.email} · роль: {roleName[me.role]}
      </p>
      <Panel title="Сменить пароль" className="max-w-xl">
        <ActionForm action={changeOwnPasswordAction} className="flex flex-col gap-4">
          <Field label="Текущий пароль" name="current" type="password" required autoComplete="current-password" />
          <Field label="Новый пароль" name="next" type="password" required minLength={12} autoComplete="new-password" hint="Минимум 12 символов" />
          <Field label="Новый пароль ещё раз" name="repeat" type="password" required autoComplete="new-password" />
          <div>
            <SaveButton>Сменить пароль</SaveButton>
          </div>
        </ActionForm>
      </Panel>
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
