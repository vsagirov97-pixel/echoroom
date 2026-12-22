import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { channels, deliverDueLater, RESEND_DAYS, unsentWhere } from "@/lib/server/notify";
import { telegramOwner } from "@/lib/server/telegram-api";
import { retryAllOutboxAction, retryOutboxAction } from "../../actions";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { fmtDateTime, outboxLabel } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Уведомления" };

async function List() {
  await requireUser(["OWNER", "ADMIN"]);
  const [messages, unsent] = await Promise.all([
    db.outboxMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.outboxMessage.count({ where: unsentWhere() }),
  ]);
  const telegramChat = await telegramOwner();
  await deliverDueLater();
  return (
    <>
      <PageTitle>Уведомления</PageTitle>
      <Panel className="mb-6">
        <p className="text-sm">
          Email: <strong>{channels.email() ? "подключён" : "не подключён"}</strong> · Telegram: <strong>{telegramChat ? "подключён" : "не подключён"}</strong>
        </p>
        <p className="mt-1 text-sm text-muted">Пока канал не подключён, сообщения сохраняются здесь со статусом «Канал не подключён» — заявки при этом не теряются.</p>
        {unsent > 0 && (
          <form action={retryAllOutboxAction} className="mt-4">
            <button className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:border-fg">Отправить все неотправленные за {RESEND_DAYS} дней ({unsent})</button>
          </form>
        )}
      </Panel>
      {messages.length === 0 ? (
        <p className="text-muted">Уведомлений пока нет.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((m) => (
            <li key={m.id} className="rounded-lg border border-line bg-elevated p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <strong>{m.channel === "EMAIL" ? "Email" : "Telegram"}</strong> → {m.recipient} · {fmtDateTime(m.createdAt)}
                  {m.bookingId && <> · <Link href={`/admin/bookings/${m.bookingId}`} className="underline">заявка</Link></>}
                </span>
                <span className="flex items-center gap-3">
                  <span className={m.status === "FAILED" ? "text-danger" : m.status === "SENT" ? "text-success" : "text-muted"}>{outboxLabel[m.status]}</span>
                  {(m.status === "FAILED" || m.status === "SKIPPED") && (
                    <form action={retryOutboxAction}>
                      <input type="hidden" name="id" value={m.id} />
                      <button className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-fg">Отправить снова</button>
                    </form>
                  )}
                </span>
              </div>
              {m.subject && <p className="mt-2 font-medium">{m.subject}</p>}
              <details className="mt-1 text-sm text-muted">
                <summary className="cursor-pointer">Текст</summary>
                <pre className="mt-2 font-sans whitespace-pre-wrap">{m.body}</pre>
              </details>
              {m.lastError && <p className="mt-2 text-xs text-danger">{m.lastError}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
