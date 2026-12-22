import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { allowedTransitions } from "@/lib/server/bookings";
import { zonedDateISO } from "@/domain/availability";
import { productionStages } from "@/content/services";
import ru from "@/messages/ru.json";
import { changeStatusAction, saveNotesAction } from "../../../actions";
import { anonymizeBookingAction } from "../../../privacy-actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { ActionForm, inputCls } from "@/components/admin/Forms";
import { Loading, PageTitle, Panel, StatusBadge } from "@/components/admin/ui";
import { contactLabel, fmtDateTime, fmtRange, outboxLabel, statusAction, statusLabel, typeLabel, TZ } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Заявка" };

const fieldLabels = ru.booking.fields as Record<string, string>;
const tri: Record<string, string> = { yes: ru.booking.yes, no: ru.booking.no, notSure: ru.booking.notSure };

function answerValue(key: string, v: unknown): string {
  if (key === "stages" && Array.isArray(v)) return v.map((i) => productionStages[i]?.title.ru ?? `#${i}`).join(", ");
  if (typeof v === "string" && tri[v]) return tri[v];
  return String(v ?? "—");
}

function contactLinks(b: { phone: string | null; email: string }) {
  const digits = b.phone?.replace(/[^\d+]/g, "") ?? "";
  return [
    { href: `mailto:${b.email}`, label: "Написать email" },
    ...(digits ? [{ href: `tel:${digits}`, label: "Позвонить" }, { href: `https://wa.me/${digits.replace("+", "")}`, label: "WhatsApp" }] : []),
  ];
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const { id } = await params;
  const b = await db.booking.findUnique({
    where: { id },
    include: { statusChanges: { orderBy: { createdAt: "desc" }, include: { byUser: { select: { name: true } } } } },
  });
  if (!b) notFound();
  const outbox = await db.outboxMessage.findMany({ where: { bookingId: b.id }, orderBy: { createdAt: "desc" } });
  const canEdit = user.role !== "EDITOR";
  const next = allowedTransitions(b.status);
  const answers = Object.entries(b.answers as Record<string, unknown>).filter(([, v]) => v !== "" && v != null);
  const expired = ["NEW", "IN_REVIEW"].includes(b.status) && b.startsAt && b.holdExpiresAt && b.holdExpiresAt < new Date();
  const timeDefault = b.startsAt
    ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ }).format(b.startsAt)
    : "";

  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/bookings" className="text-muted hover:text-fg">← Все заявки</Link></p>
      <PageTitle aside={<StatusBadge status={b.status} className="text-sm" />}>
        Заявка {b.publicRef}
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Panel title="Что нужно">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[200px_1fr]">
              <dt className="text-sm text-subtle">Услуга</dt><dd>{b.serviceTitle} <span className="text-sm text-subtle">· {typeLabel[b.type]}</span></dd>
              {b.startsAt && (<><dt className="text-sm text-subtle">Время (Рига)</dt><dd className="font-semibold">{fmtRange(b.startsAt, b.endsAt)}{expired && <span className="ml-2 text-sm font-normal text-warning">удержание слота истекло — время может быть занято</span>}</dd></>)}
              {answers.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-sm text-subtle">{fieldLabels[k] ?? k}</dt>
                  <dd className="whitespace-pre-line break-words">{answerValue(k, v)}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel title="Клиент">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[200px_1fr]">
              <dt className="text-sm text-subtle">Имя</dt><dd>{b.name}</dd>
              <dt className="text-sm text-subtle">Email</dt><dd className="break-all">{b.email}</dd>
              {b.phone && (<><dt className="text-sm text-subtle">Телефон</dt><dd>{b.phone}</dd></>)}
              <dt className="text-sm text-subtle">Предпочитает</dt><dd>{contactLabel[b.preferredContact]}</dd>
              {b.comment && (<><dt className="text-sm text-subtle">Комментарий</dt><dd className="whitespace-pre-line">{b.comment}</dd></>)}
              <dt className="text-sm text-subtle">Язык</dt><dd className="uppercase">{b.locale}</dd>
              <dt className="text-sm text-subtle">Согласие</dt><dd className="text-sm">{fmtDateTime(b.consentAt)} · {b.consentVersion}</dd>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              {contactLinks(b).map((l) => (
                <a key={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="rounded-full border border-line px-4 py-1.5 text-sm font-medium hover:border-fg">
                  {l.label}
                </a>
              ))}
            </div>
          </Panel>

          <Panel title="История">
            <ol className="flex flex-col gap-3">
              {b.statusChanges.map((c) => (
                <li key={c.id} className="text-sm">
                  <span className="font-semibold">{c.from === c.to ? "Время изменено" : `${c.from ? `${statusLabel[c.from]} → ` : ""}${statusLabel[c.to]}`}</span>
                  <span className="text-muted"> · {fmtDateTime(c.createdAt)} · {c.byUser?.name ?? "сайт"}{c.notifiedClient ? " · клиент уведомлён" : ""}</span>
                  {c.note && <p className="mt-1 whitespace-pre-line text-muted">«{c.note}»</p>}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Уведомления по заявке">
            {outbox.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {outbox.map((m) => (
                  <li key={m.id}>
                    <span className="font-medium">{m.channel === "EMAIL" ? "Email" : "Telegram"}</span> → {m.recipient}: {m.subject ?? m.kind}
                    <span className="text-muted"> · {outboxLabel[m.status]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Уведомлений нет.</p>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          {canEdit && next.length > 0 && (
            <Panel title="Действия">
              <ActionForm action={changeStatusAction} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={b.id} />
                {b.startsAt && next.includes("CONFIRMED") && (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 text-sm font-medium">Время при подтверждении (Рига)</legend>
                    <div className="grid grid-cols-[1fr_140px] gap-2">
                      <input type="date" name="newDate" defaultValue={zonedDateISO(b.startsAt, TZ)} aria-label="Дата" className={inputCls} />
                      <input type="time" name="newTime" step={900} defaultValue={timeDefault} aria-label="Время" className={inputCls} />
                    </div>
                    <p className="text-xs text-subtle">Измените, чтобы перенести. Пересечения с другими бронями проверяются.</p>
                  </fieldset>
                )}
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Комментарий для клиента (необязательно)
                  <textarea name="note" rows={3} className={inputCls} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="notify" defaultChecked className="accent-accent" />
                  Уведомить клиента по email
                </label>
                <div className="flex flex-col gap-2">
                  {next.map((to) => (
                    <button
                      key={to}
                      type="submit"
                      name="to"
                      value={to}
                      className={
                        to === "CONFIRMED"
                          ? "h-11 rounded-full bg-accent font-semibold text-white hover:bg-accent-ink"
                          : "h-11 rounded-full border border-line font-semibold hover:border-fg"
                      }
                    >
                      {statusAction[to]}
                    </button>
                  ))}
                </div>
              </ActionForm>
            </Panel>
          )}

          {canEdit && b.status === "CONFIRMED" && b.startsAt && (
            <Panel title="Перенести сессию">
              <ActionForm action={changeStatusAction} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="to" value="CONFIRMED" />
                <input type="hidden" name="move" value="1" />
                <div className="grid grid-cols-[1fr_140px] gap-2">
                  <input type="date" name="newDate" required defaultValue={zonedDateISO(b.startsAt, TZ)} aria-label="Новая дата" className={inputCls} />
                  <input type="time" name="newTime" required step={900} defaultValue={timeDefault} aria-label="Новое время" className={inputCls} />
                </div>
                <p className="text-xs text-subtle">Время по Риге, длительность сохраняется. Пересечения с другими бронями и блокировками проверяются.</p>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Комментарий к переносу (необязательно)
                  <textarea name="note" rows={2} className={inputCls} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="notify" defaultChecked className="accent-accent" />
                  Сообщить клиенту новое время по email
                </label>
                <button type="submit" className="h-11 rounded-full bg-accent font-semibold text-white hover:bg-accent-ink">Перенести</button>
              </ActionForm>
            </Panel>
          )}

          {canEdit && (
            <Panel title="Внутренняя заметка">
              <ActionForm action={saveNotesAction} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={b.id} />
                <textarea name="internalNotes" rows={5} defaultValue={b.internalNotes ?? ""} aria-label="Внутренняя заметка" className={inputCls} />
                <p className="text-xs text-subtle">Видна только в админке.</p>
                <button type="submit" className="h-10 rounded-full border border-line font-semibold hover:border-fg">Сохранить заметку</button>
              </ActionForm>
            </Panel>
          )}
          <p className="text-xs text-subtle">Получена {fmtDateTime(b.createdAt)}. Заявки никогда не подтверждаются автоматически.</p>
          {b.anonymizedAt ? (
            <p className="text-sm text-muted">Персональные данные анонимизированы {fmtDateTime(b.anonymizedAt)}.</p>
          ) : (
            canEdit && (
              <form action={anonymizeBookingAction}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmButton message="Стереть имя, контакты и ответы клиента в этой заявке? Отменить нельзя." className="rounded-full border border-danger/40 px-4 py-1.5 text-sm font-semibold text-danger hover:bg-danger/5">
                  Анонимизировать заявку
                </ConfirmButton>
              </form>
            )
          )}
        </div>
      </div>
    </>
  );
}

export default function BookingPage(props: PageProps<"/admin/bookings/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={props.params} />
    </Suspense>
  );
}
