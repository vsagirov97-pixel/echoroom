import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/Forms";
import { Field, SaveButton } from "@/components/admin/Fields";
import { Loading } from "@/components/admin/ui";
import { Logo } from "@/components/site/Logo";
import { getSettings } from "@/lib/server/content";
import { channels } from "@/lib/server/notify";
import { requestResetAction, resetPasswordAction } from "../reset-actions";

// The address holds a one-time token: never pass it on in a Referer header.
export const metadata: Metadata = { title: "Восстановление пароля", referrer: "no-referrer" };

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await searchParams;
  if (typeof token === "string" && token) {
    return (
      <ActionForm action={resetPasswordAction} className="flex flex-col gap-4">
        <input type="hidden" name="token" value={token} />
        <Field label="Новый пароль" name="next" type="password" autoComplete="new-password" required minLength={12} hint="Минимум 12 символов" />
        <Field label="Повторите пароль" name="repeat" type="password" autoComplete="new-password" required minLength={12} />
        <SaveButton>Сохранить пароль</SaveButton>
      </ActionForm>
    );
  }
  if (channels.email()) {
    return (
      <ActionForm action={requestResetAction} className="flex flex-col gap-4">
        <p className="text-muted">Пришлём ссылку, по которой можно задать новый пароль.</p>
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <SaveButton>Отправить ссылку</SaveButton>
      </ActionForm>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p>Почта к сайту пока не подключена, поэтому ссылку прислать нельзя.</p>
      <p><b>Сотрудник:</b> попросите владельца задать вам новый пароль в разделе «Пользователи».</p>
      <p><b>Владелец:</b> пароль меняется в настройках хостинга.</p>
      <ol className="ml-5 list-decimal space-y-2">
        <li>Vercel → проект → Settings → Environment Variables.</li>
        <li>Добавьте <code className="break-all">ADMIN_RESET_PASSWORD</code>: новый пароль, минимум 12 символов.</li>
        <li>Deployments → последний → ⋯ → Redeploy.</li>
        <li>Войдите с новым паролем и удалите эту переменную.</li>
      </ol>
    </div>
  );
}

export default async function ResetPage(props: PageProps<"/admin/reset">) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Logo name={(await getSettings()).siteName} className="font-display text-4xl leading-none" />
        <h1 className="mt-8 mb-8 text-4xl">Новый пароль</h1>
        <Suspense fallback={<Loading />}>
          <Content searchParams={props.searchParams} />
        </Suspense>
        <p className="mt-8 text-center text-sm"><Link href="/admin/login" className="text-muted underline underline-offset-2 hover:text-fg">Перейти ко входу</Link></p>
      </div>
    </main>
  );
}
