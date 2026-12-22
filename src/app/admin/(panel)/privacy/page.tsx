import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getPrivacySettings } from "@/lib/server/privacy";
import { anonymizeRequestAction, finishRequestAction, runRetentionAction, saveRetentionAction } from "../../privacy-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Check, Field, SaveButton } from "@/components/admin/Fields";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { fmtDateTime } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Персональные данные (GDPR)" };

const kindLabel = { ACCESS: "Копия данных", DELETE: "Удаление данных" } as const;
const statusLabel = { UNVERIFIED: "Не подтверждён", VERIFIED: "Ждёт ответа", COMPLETED: "Выполнен", REJECTED: "Отклонён" } as const;

async function Content() {
  const me = await requireUser(["OWNER", "ADMIN"]);
  const [requests, settings] = await Promise.all([
    db.dataRequest.findMany({ where: { status: { not: "UNVERIFIED" } }, orderBy: [{ status: "desc" }, { createdAt: "desc" }], take: 100 }),
    getPrivacySettings(),
  ]);
  const counts = await Promise.all(requests.map((r) => db.booking.count({ where: { email: r.email } })));
  const deadline = (d: Date | null) => (d ? new Date(d.getTime() + 30 * 86_400_000) : null);

  return (
    <>
      <PageTitle>Персональные данные</PageTitle>
      <p className="mb-6 max-w-2xl text-sm text-muted">
        Запросы приходят с формы «Запрос о своих данных» и появляются здесь только после подтверждения по ссылке из письма. По GDPR ответить нужно в течение месяца.
      </p>

      {requests.length === 0 ? (
        <p className="mb-10 rounded-lg border border-line bg-elevated p-8 text-center text-muted">Подтверждённых запросов нет.</p>
      ) : (
        <div className="mb-10 flex flex-col gap-4">
          {requests.map((r, i) => (
            <Panel key={r.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p>
                  <span className="font-semibold">{kindLabel[r.kind]}</span> · <span className="break-all">{r.email}</span>
                  <span className="text-muted"> · заявок с этим email: {counts[i]}</span>
                </p>
                <p className="text-sm">
                  <span className={r.status === "VERIFIED" ? "font-semibold text-warning" : "text-muted"}>{statusLabel[r.status]}</span>
                  {r.status === "VERIFIED" && <span className="text-muted"> · ответить до {fmtDateTime(deadline(r.verifiedAt))}</span>}
                </p>
              </div>
              {r.status === "VERIFIED" ? (
                <div className="mt-4 flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    <a href={`/api/admin/privacy/export?request=${r.id}`} className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:border-fg">
                      Скачать данные (JSON)
                    </a>
                    {counts[i] > 0 && (
                      <form action={anonymizeRequestAction}>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton message={`Анонимизировать все заявки ${r.email}? Имя, контакты и ответы будут стёрты безвозвратно.`} className="rounded-full border border-danger/40 px-4 py-1.5 text-sm font-semibold text-danger hover:bg-danger/5">
                          Анонимизировать заявки ({counts[i]})
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                  <ActionForm action={finishRequestAction} className="flex flex-col gap-3">
                    <input type="hidden" name="id" value={r.id} />
                    <Field label="Комментарий для человека" name="note" aria-label={`Комментарий: ${r.email}`} hint="Для копии данных: приложите JSON к ответному письму вручную. Для отказа — причина обязательна." />
                    <Check name="notify" defaultChecked label="Сообщить по email" aria-label={`Сообщить по email: ${r.email}`} />
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" name="outcome" value="COMPLETED" className="h-10 rounded-full bg-fg px-5 text-sm font-semibold text-canvas hover:bg-ink">
                        Отметить выполненным
                      </button>
                      <button type="submit" name="outcome" value="REJECTED" className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:border-fg">
                        Отклонить
                      </button>
                    </div>
                  </ActionForm>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  Закрыт {fmtDateTime(r.completedAt)}
                  {r.note && <> · «{r.note}»</>}
                </p>
              )}
            </Panel>
          ))}
        </div>
      )}

      <Panel title="Сроки хранения заявок">
        <p className="mb-4 max-w-2xl text-sm text-muted">
          Сроки — юридическое решение студии; значения ниже — предложение из плана, их нужно согласовать с юристом. После включения раз в сутки (задача по расписанию)
          персональные поля старых заявок стираются. Технические данные (старые попытки входа, истёкшие сеансы) очищаются всегда.
        </p>
        {me.role === "OWNER" ? (
          <>
            <ActionForm action={saveRetentionAction} className="flex flex-col gap-4">
              <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                <Field label="Выполненные и подтверждённые, мес." name="completedMonths" type="number" min={1} max={120} defaultValue={settings.completedMonths} />
                <Field label="Отклонённые, отменённые, без ответа, мес." name="closedMonths" type="number" min={1} max={120} defaultValue={settings.closedMonths} />
              </div>
              <Check name="retentionEnabled" defaultChecked={settings.retentionEnabled} label="Автоматически анонимизировать старые заявки" />
              <div>
                <SaveButton />
              </div>
            </ActionForm>
            <ActionForm action={runRetentionAction} className="mt-6 border-t border-line pt-4">
              <p className="mb-3 text-sm text-muted">
                Последний запуск: {fmtDateTime(settings.lastRunAt)}
                {settings.lastRunAt && ` · анонимизировано: ${settings.lastRunAnonymized}`}
              </p>
              <button type="submit" className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:border-fg">
                Запустить очистку сейчас
              </button>
            </ActionForm>
          </>
        ) : (
          <p className="text-sm">
            Автоочистка {settings.retentionEnabled ? "включена" : "выключена"}: {settings.completedMonths} / {settings.closedMonths} мес. Менять может владелец.
          </p>
        )}
      </Panel>
    </>
  );
}

export default function PrivacyAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
