import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { channels, ownerEmail } from "@/lib/server/notify";
import { getIntegration, googleConfigured, redirectUri } from "@/lib/server/google-calendar";
import { disconnectGoogleAction, testChannelAction, testGoogleAction } from "../../integration-actions";
import { ActionForm } from "@/components/admin/Forms";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { fmtDateTime } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Интеграции" };

const btn = "inline-flex h-10 items-center rounded-full border border-line px-5 text-sm font-semibold hover:border-fg";
const googleMsg: Record<string, string> = {
  connected: "Google Calendar подключён.",
  denied: "Доступ в Google не был выдан.",
  error: "Не удалось подключить Google Calendar. Попробуйте ещё раз.",
  not_configured: "Сначала нужно задать ключи Google на сервере.",
};

function Status({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <p className={ok ? "font-semibold text-success" : "font-semibold text-warning"}>{children}</p>;
}

function Env({ names }: { names: string[] }) {
  return (
    <p className="mt-2 text-sm text-muted">
      Переменные окружения на сервере: {names.map((n, i) => (
        <span key={n}>
          {i > 0 && ", "}
          <code className="rounded bg-surface px-1">{n}</code>
        </span>
      ))}
      . Значения не хранятся в коде и не показываются здесь.
    </p>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser(["OWNER", "ADMIN"]);
  const sp = await searchParams;
  const g = await getIntegration();
  const configured = googleConfigured();
  const connected = configured && Boolean(g?.refreshTokenEnc);
  const msg = typeof sp.google === "string" ? googleMsg[sp.google] : undefined;

  return (
    <>
      <PageTitle>Интеграции</PageTitle>
      <p className="mb-6 max-w-2xl text-sm text-muted">Всё необязательно: без интеграций заявки принимаются и видны в админке. Подключайте по мере готовности.</p>
      {msg && <p role="status" className="mb-6 rounded-lg border border-line bg-elevated p-4 text-sm">{msg}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Email-уведомления">
          <Status ok={channels.email()}>{channels.email() ? "Почта настроена" : "Почта не настроена"}</Status>
          <p className="mt-2 text-sm">Уведомления владельцу: {ownerEmail() ?? <span className="text-warning">адрес не задан</span>}</p>
          <Env names={["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM", "OWNER_NOTIFY_EMAIL"]} />
          {channels.email() && (
            <ActionForm action={testChannelAction} className="mt-4">
              <input type="hidden" name="channel" value="EMAIL" />
              <button type="submit" className={btn}>Отправить тестовое письмо</button>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Telegram">
          <Status ok={channels.telegram()}>{channels.telegram() ? "Telegram настроен" : "Telegram не настроен"}</Status>
          <p className="mt-2 text-sm text-muted">Создайте бота через @BotFather, добавьте его в чат и укажите токен и id чата.</p>
          <Env names={["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"]} />
          {channels.telegram() && (
            <ActionForm action={testChannelAction} className="mt-4">
              <input type="hidden" name="channel" value="TELEGRAM" />
              <button type="submit" className={btn}>Отправить тестовое сообщение</button>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Google Calendar" className="lg:col-span-2">
          {!configured ? (
            <>
              <Status ok={false}>Не настроено на сервере</Status>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted">
                <li>В Google Cloud Console создайте OAuth-клиент типа «Веб-приложение» и включите Google Calendar API.</li>
                <li>
                  Добавьте разрешённый адрес перенаправления: <code className="rounded bg-surface px-1 break-all">{redirectUri()}</code>
                </li>
                <li>Задайте ключи на сервере и перезапустите сайт — здесь появится кнопка «Подключить».</li>
              </ol>
              <Env names={["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]} />
            </>
          ) : !connected ? (
            <>
              <Status ok={false}>Не подключено</Status>
              <p className="mt-2 text-sm text-muted">
                Сайт будет видеть только интервалы «занято» (без названий и участников событий) и добавлять подтверждённые брони — с номером заявки и услугой, без данных клиента.
              </p>
              {me.role === "OWNER" ? (
                // Full page navigation on purpose: the API route redirects to Google.
                // eslint-disable-next-line @next/next/no-html-link-for-pages
                <a href="/api/admin/google/connect" className="mt-4 inline-flex h-11 items-center rounded-full bg-fg px-6 font-semibold text-canvas hover:bg-ink">
                  Подключить Google Calendar
                </a>
              ) : (
                <p className="mt-3 text-sm">Подключить может владелец.</p>
              )}
            </>
          ) : (
            <>
              <Status ok={!g?.lastError}>{g?.lastError ? "Подключено, но есть ошибка" : "Подключено"}</Status>
              <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[200px_1fr]">
                <dt className="text-subtle">Аккаунт</dt><dd>{g?.accountEmail ?? "—"}</dd>
                <dt className="text-subtle">Календарь</dt><dd>{g?.calendarId}</dd>
                <dt className="text-subtle">Подключено</dt><dd>{fmtDateTime(g?.connectedAt)}</dd>
                <dt className="text-subtle">Последняя синхронизация</dt><dd>{fmtDateTime(g?.busyCachedAt)}</dd>
                {g?.lastError && (<><dt className="text-subtle">Ошибка</dt><dd className="text-danger">{fmtDateTime(g.lastErrorAt)} · {g.lastError}</dd></>)}
              </dl>
              <p className="mt-3 text-sm text-muted">Если Google недоступен, заявки продолжают приниматься — проверьте время вручную перед подтверждением.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionForm action={testGoogleAction}>
                  <button type="submit" className={btn}>Проверить связь</button>
                </ActionForm>
                {me.role === "OWNER" && (
                  <form action={disconnectGoogleAction}>
                    <ConfirmButton message="Отключить Google Calendar?" className="inline-flex h-10 items-center rounded-full border border-danger/40 px-5 text-sm font-semibold text-danger hover:bg-danger/5">
                      Отключить
                    </ConfirmButton>
                  </form>
                )}
              </div>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function IntegrationsPage(props: PageProps<"/admin/integrations">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
