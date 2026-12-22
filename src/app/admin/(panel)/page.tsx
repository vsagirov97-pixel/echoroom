import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { channels, deliverDueLater, ownerEmail } from "@/lib/server/notify";
import { telegramOwner } from "@/lib/server/telegram-api";
import { getSchedule } from "@/lib/server/schedule";
import { Loading, PageTitle, Panel, StatusBadge } from "@/components/admin/ui";
import { fmtDateTime, fmtRange } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Обзор" };

async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const forbidden = sp.error === "forbidden" && (
    <p role="alert" className="mb-6 rounded-lg border border-danger/30 bg-danger/5 p-4 text-sm text-danger">У вашей роли нет доступа к этому разделу.</p>
  );
  if (user.role === "EDITOR") {
    return (
      <>
        <PageTitle>Обзор</PageTitle>
        {forbidden}
        <Panel title="Ваши разделы">
          <ul className="flex flex-wrap gap-4 font-semibold">
            <li><Link href="/admin/portfolio" className="underline underline-offset-2">Портфолио</Link></li>
            <li><Link href="/admin/about" className="underline underline-offset-2">О студии</Link></li>
            <li><Link href="/admin/testimonials" className="underline underline-offset-2">Отзывы</Link></li>
            <li><Link href="/admin/faq" className="underline underline-offset-2">FAQ</Link></li>
          </ul>
          <p className="mt-2 text-sm text-muted">Роль «редактор» управляет портфолио, страницей «О студии», отзывами и FAQ. Заявки, цены и настройки доступны владельцу и администраторам.</p>
        </Panel>
      </>
    );
  }
  await deliverDueLater(); // retries of failed notifications
  const now = new Date();
  const week = new Date(now.getTime() + 7 * 86_400_000);
  const [counts, upcoming, recent, schedule, failed, draftPrices, settings, gdpr] = await Promise.all([
    db.booking.groupBy({ by: ["status"], _count: true }),
    db.booking.findMany({ where: { status: "CONFIRMED", startsAt: { gte: now, lt: week } }, orderBy: { startsAt: "asc" }, take: 10 }),
    db.booking.findMany({ where: { status: { in: ["NEW", "IN_REVIEW"] } }, orderBy: { createdAt: "desc" }, take: 10 }),
    getSchedule(),
    db.outboxMessage.count({ where: { status: "FAILED" } }),
    db.service.count({ where: { isActive: true, priceDraft: true, priceType: { not: "INDIVIDUAL" } } }),
    db.siteSettings.findUnique({ where: { id: 1 } }),
    db.dataRequest.count({ where: { status: "VERIFIED" } }),
  ]);
  const telegramChat = await telegramOwner();
  const hasContacts = Boolean(settings && (settings.phone || settings.email) && settings.address);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  const checklist: { ok: boolean; text: string; href?: string }[] = [
    { ok: schedule.confirmedByOwner, href: "/admin/schedule", text: schedule.confirmedByOwner ? "Рабочие часы студии подтверждены" : "Подтвердите рабочие часы студии (сейчас действуют технические значения по умолчанию)" },
    { ok: draftPrices === 0, href: "/admin/services", text: draftPrices ? `Подтвердите цены: ${draftPrices} помечены как предварительные` : "Цены подтверждены" },
    { ok: hasContacts, href: "/admin/settings", text: hasContacts ? "Контакты студии заполнены" : "Заполните контакты и адрес студии" },
    { ok: Boolean(ownerEmail()) && channels.email(), href: "/admin/integrations", text: "Email-уведомления владельцу (SMTP_HOST, MAIL_FROM, OWNER_NOTIFY_EMAIL)" },
    { ok: Boolean(telegramChat), href: "/admin/integrations", text: "Telegram-бот: заявки и вопросы клиентов приходят вам в Telegram — необязательно" },
    { ok: gdpr === 0, href: "/admin/privacy", text: gdpr ? `Запросы о персональных данных ждут ответа: ${gdpr}` : "Нет открытых запросов о персональных данных" },
    { ok: failed === 0, href: "/admin/notifications", text: failed ? `Есть неотправленные уведомления: ${failed}` : "Все уведомления доставлены или в очереди" },
  ];

  return (
    <>
      <PageTitle>Обзор</PageTitle>
      {forbidden}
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
              <span className={c.ok ? "text-muted" : ""}>
                {c.href && !c.ok ? <Link href={c.href} className="underline underline-offset-2">{c.text}</Link> : c.text}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

export default function AdminHome(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}
