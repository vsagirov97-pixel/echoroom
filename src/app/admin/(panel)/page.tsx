import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { channels, ownerEmail } from "@/lib/server/notify";
import { getSchedule } from "@/lib/server/schedule";
import { Loading, PageTitle, Panel, StatusBadge } from "@/components/admin/ui";
import { fmtDateTime, fmtRange } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Обзор" };

async function Dashboard() {
  await requireUser();
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 86_400_000);
  const [counts, upcoming, recent, schedule, failed] = await Promise.all([
    db.booking.groupBy({ by: ["status"], _count: true }),
    db.booking.findMany({ where: { status: "CONFIRMED", startsAt: { gte: now, lt: week } }, orderBy: { startsAt: "asc" }, take: 10 }),
    db.booking.findMany({ where: { status: { in: ["NEW", "IN_REVIEW"] } }, orderBy: { createdAt: "desc" }, take: 10 }),
    getSchedule(),
    db.outboxMessage.count({ where: { status: "FAILED" } }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  const checklist = [
    { ok: schedule.confirmedByOwner, text: "Рабочие часы студии подтверждены (сейчас действуют технические значения по умолчанию)" },
    { ok: Boolean(ownerEmail()) && channels.email(), text: "Email-уведомления владельцу (SMTP_HOST, MAIL_FROM, OWNER_NOTIFY_EMAIL)" },
    { ok: channels.telegram(), text: "Telegram-уведомления (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID) — необязательно" },
    { ok: failed === 0, text: failed ? `Есть неотправленные уведомления: ${failed}` : "Все уведомления доставлены или в очереди" },
  ];

  return (
    <>
      <PageTitle>Обзор</PageTitle>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Новые", count("NEW"), "/admin/bookings?status=NEW"],
          ["В работе", count("IN_REVIEW"), "/admin/bookings?status=IN_REVIEW"],
          ["Подтверждены", count("CONFIRMED"), "/admin/bookings?status=CONFIRMED"],
          ["Завершены", count("COMPLETED"), "/admin/bookings?status=COMPLETED"],
        ].map(([label, n, href]) => (
          <Link key={label as string} href={href as string} className="rounded-lg border border-line bg-elevated p-5 hover:border-fg">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 font-display text-5xl tabular-nums">{n}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Ждут ответа">
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-accent-ink">
                    <span>
                      <span className="font-semibold">{b.publicRef}</span> · {b.serviceTitle}
                      <span className="block text-sm text-muted">{b.name} · {fmtDateTime(b.createdAt)}</span>
                    </span>
                    <StatusBadge status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Новых заявок нет.</p>
          )}
        </Panel>
        <Panel title="Ближайшие сессии (7 дней)">
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/bookings/${b.id}`} className="block py-3 hover:text-accent-ink">
                    <span className="font-semibold">{fmtRange(b.startsAt, b.endsAt)}</span>
                    <span className="block text-sm text-muted">{b.serviceTitle} · {b.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Подтверждённых сессий на неделю нет.</p>
          )}
        </Panel>
      </div>

      <Panel title="Что нужно настроить" className="mt-6">
        <ul className="flex flex-col gap-2">
          {checklist.map((c) => (
            <li key={c.text} className="flex gap-3 text-sm">
              <span className={c.ok ? "text-success" : "text-warning"} aria-hidden>{c.ok ? "✓" : "!"}</span>
              <span className={c.ok ? "text-muted" : ""}>{c.text}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}
