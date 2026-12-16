import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getSchedule } from "@/lib/server/schedule";
import { addBlockAction, deleteBlockAction, saveScheduleAction } from "../../content-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Check, Field, SaveButton, Select } from "@/components/admin/Fields";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { fmtDateTime } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Расписание" };

const DAYS = [
  ["mon", "Понедельник"], ["tue", "Вторник"], ["wed", "Среда"], ["thu", "Четверг"], ["fri", "Пятница"], ["sat", "Суббота"], ["sun", "Воскресенье"],
] as const;
const DURATIONS = [30, 60, 90, 120, 180, 240];

async function Content() {
  await requireUser(["OWNER", "ADMIN"]);
  const s = await getSchedule();
  const blocks = await db.blockedPeriod.findMany({ where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } });
  return (
    <>
      <PageTitle>Расписание</PageTitle>
      {!s.confirmedByOwner && (
        <p className="mb-6 rounded-lg border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
          Сейчас действуют технические значения по умолчанию, а не реальные часы студии. Проверьте и сохраните расписание.
        </p>
      )}
      <ActionForm action={saveScheduleAction} className="flex flex-col gap-6">
        <Panel title="Рабочие часы (время Риги)">
          <div className="flex flex-col divide-y divide-line">
            {DAYS.map(([d, label]) => {
              const r = s.weeklyHours[d]?.[0];
              return (
                <div key={d} className="grid items-center gap-3 py-3 sm:grid-cols-[180px_1fr]">
                  <Check name={`${d}.open`} defaultChecked={Boolean(r)} label={label} />
                  <div className="grid max-w-xs grid-cols-2 gap-2">
                    <input type="time" name={`${d}.start`} defaultValue={r?.start ?? "10:00"} step={900} aria-label={`${label}: начало`} className="rounded-md border border-line bg-elevated px-3 py-2" />
                    <input type="time" name={`${d}.end`} defaultValue={r?.end ?? "20:00"} step={900} aria-label={`${label}: конец`} className="rounded-md border border-line bg-elevated px-3 py-2" />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Правила бронирования">
          <fieldset className="mb-5">
            <legend className="mb-2 text-sm font-medium">Длительности сессии на выбор</legend>
            <div className="flex flex-wrap gap-4">
              {DURATIONS.map((m) => (
                <Check key={m} name="durations" value={String(m)} defaultChecked={s.allowedDurations.includes(m)} label={m % 60 ? `${m} мин` : `${m / 60} ч`} />
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Select label="Шаг начала сессии" name="slotStepMinutes" defaultValue={String(s.slotStepMinutes)} options={[["15", "15 мин"], ["30", "30 мин"], ["60", "1 час"]]} />
            <Field label="Перерыв между сессиями, мин" name="bufferMinutes" type="number" min={0} max={120} defaultValue={s.bufferMinutes} />
            <Field label="Записаться не позже чем за, ч" name="minNoticeHours" type="number" min={0} max={336} defaultValue={s.minNoticeHours} />
            <Field label="Бронирование вперёд, дней" name="maxAdvanceDays" type="number" min={1} max={365} defaultValue={s.maxAdvanceDays} />
            <Field label="Держать слот за заявкой, ч" name="pendingHoldHours" type="number" min={1} max={168} defaultValue={s.pendingHoldHours} hint="Пока вы не ответили" />
          </div>
        </Panel>
        <div>
          <SaveButton>Сохранить расписание</SaveButton>
        </div>
      </ActionForm>

      <Panel title="Заблокированное время" className="mt-10">
        <p className="mb-4 text-sm text-muted">Отпуск, ремонт, личные дела — это время не будет предлагаться посетителям. Причина видна только в админке.</p>
        {blocks.length > 0 && (
          <ul className="mb-6 divide-y divide-line rounded-md border border-line">
            {blocks.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  {fmtDateTime(b.startsAt)} — {fmtDateTime(b.endsAt)}
                  {b.reason && <span className="text-muted"> · {b.reason}</span>}
                </span>
                {b.source === "MANUAL" && (
                  <form action={deleteBlockAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <button className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-fg" aria-label={`Удалить блокировку ${fmtDateTime(b.startsAt)}`}>
                      Удалить
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addBlockAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_2fr_auto] lg:items-end">
          <Field label="С (дата)" name="fromDate" type="date" required />
          <Field label="С (время)" name="fromTime" type="time" step={900} hint="Пусто = с начала дня" />
          <Field label="По (дата)" name="toDate" type="date" required />
          <Field label="По (время)" name="toTime" type="time" step={900} hint="Пусто = до конца дня" />
          <Field label="Причина (для себя)" name="reason" />
          <SaveButton>Заблокировать</SaveButton>
        </ActionForm>
      </Panel>
    </>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
