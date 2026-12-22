import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { fmtDateTime, statusLabel } from "@/components/admin/labels";

export const metadata: Metadata = { title: "Журнал действий" };

const actionLabel: Record<string, string> = {
  "auth.login": "Вход в админку",
  "booking.notes": "Заметка к заявке",
  "service.create": "Новая услуга",
  "service.update": "Изменена услуга",
  "settings.update": "Изменены настройки сайта",
  "schedule.update": "Изменено расписание",
  "block.create": "Заблокировано время",
  "block.delete": "Снята блокировка",
  "portfolio.create": "Добавлена работа",
  "portfolio.update": "Изменена работа",
  "portfolio.delete": "Удалена работа",
  "faq.create": "Новый вопрос FAQ",
  "faq.update": "Изменён вопрос FAQ",
  "faq.delete": "Удалён вопрос FAQ",
  "testimonial.create": "Добавлен отзыв",
  "testimonial.update": "Изменён отзыв",
  "testimonial.delete": "Удалён отзыв",
  "user.create": "Создан пользователь",
  "user.update": "Изменён пользователь",
  "user.password": "Сменён свой пароль",
  "user.password.reset": "Пароль восстановлен по ссылке",
  "user.password.recovery": "Пароль восстановлен через хостинг",
  "booking.export": "Скачаны все заявки",
  "photo.create": "Добавлено фото студии",
  "photo.update": "Изменено фото студии",
  "photo.delete": "Удалено фото студии",
  "equipment.create": "Добавлено оборудование",
  "equipment.update": "Изменено оборудование",
  "equipment.delete": "Удалено оборудование",
  "equipment.photo": "Добавлено фото оборудования",
  "equipment.photo_remove": "Удалено фото оборудования",
  "google.connect": "Подключён Google Календарь",
  "google.disconnect": "Отключён Google Календарь",
  "telegram.connect": "Включён Telegram-бот",
  "telegram.disconnect": "Выключен Telegram-бот",
  "booking.anonymize": "Удалены личные данные из заявки",
  "privacy.anonymize": "Удалены личные данные по запросу",
  "privacy.export": "Выгружены личные данные по запросу",
  "privacy.completed": "Запрос о данных выполнен",
  "privacy.rejected": "Запрос о данных отклонён",
  "privacy.retention": "Изменены сроки хранения",
  "privacy.retention.run": "Очищены старые данные",
};

const href: Record<string, (id: string) => string> = {
  Booking: (id) => `/admin/bookings/${id}`,
  Service: (id) => `/admin/services/${id}`,
  PortfolioItem: (id) => `/admin/portfolio/${id}`,
  FaqItem: (id) => `/admin/faq/${id}`,
  Testimonial: (id) => `/admin/testimonials/${id}`,
};

function label(action: string) {
  if (action === "booking.reschedule") return "Сессия перенесена";
  if (action.startsWith("booking.status.")) {
    const status = action.split(".").pop() ?? "";
    return `Статус заявки → ${statusLabel[status as keyof typeof statusLabel] ?? status}`;
  }
  return actionLabel[action] ?? action;
}

async function List() {
  await requireUser(["OWNER"]);
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { user: { select: { name: true } } } });
  return (
    <>
      <PageTitle>Журнал действий</PageTitle>
      <p className="mb-6 text-sm text-muted">Последние 300 действий в админке. Записи не редактируются.</p>
      <div className="overflow-x-auto rounded-lg border border-line bg-elevated">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-subtle">
            <tr>
              <th className="px-3 py-3 sm:px-4 font-semibold">Когда</th>
              <th className="px-3 py-3 sm:px-4 font-semibold">Кто</th>
              <th className="px-3 py-3 sm:px-4 font-semibold">Что</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2.5 text-muted sm:px-4 sm:whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                <td className="px-3 py-2.5 whitespace-normal sm:px-4">{r.user?.name ?? "система"}</td>
                <td className="px-3 py-2.5 [overflow-wrap:anywhere] sm:px-4">
                  {r.entityId && href[r.entity] ? <Link href={href[r.entity](r.entityId)} className="underline underline-offset-2">{label(r.action)}</Link> : label(r.action)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function AuditPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
