import type { BookingStatus, BookingType, ContactMethod, OutboxStatus } from "@/generated/prisma/enums";

export const statusLabel: Record<BookingStatus, string> = {
  NEW: "Новая",
  IN_REVIEW: "В работе",
  CONFIRMED: "Подтверждена",
  REJECTED: "Отклонена",
  CANCELLED: "Отменена",
  COMPLETED: "Завершена",
};

/** Action button text for moving INTO a status. */
export const statusAction: Record<BookingStatus, string> = {
  NEW: "Вернуть в новые",
  IN_REVIEW: "Взять в работу",
  CONFIRMED: "Подтвердить",
  REJECTED: "Отклонить",
  CANCELLED: "Отменить",
  COMPLETED: "Отметить завершённой",
};

export const statusTone: Record<BookingStatus, string> = {
  NEW: "bg-accent text-white",
  IN_REVIEW: "bg-warning/15 text-warning",
  CONFIRMED: "bg-success/15 text-success",
  REJECTED: "bg-fg/10 text-muted",
  CANCELLED: "bg-fg/10 text-muted",
  COMPLETED: "bg-fg/10 text-fg",
};

export const typeLabel: Record<BookingType, string> = { SESSION: "Сессия в студии", ORDER: "Заказ работы", PROJECT: "Проект" };

export const contactLabel: Record<ContactMethod, string> = { PHONE: "Телефон", EMAIL: "Email", TELEGRAM: "Telegram", WHATSAPP: "WhatsApp" };

export const outboxLabel: Record<OutboxStatus, string> = { PENDING: "В очереди", SENT: "Отправлено", FAILED: "Ошибка", SKIPPED: "Канал не подключён" };

export const TZ = "Europe/Riga";

export function fmtDateTime(d: Date | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: TZ, hourCycle: "h23" }).format(d);
}

export function fmtRange(start: Date | null, end: Date | null) {
  if (!start || !end) return "—";
  const day = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "long", timeZone: TZ }).format(start);
  const t = (d: Date) => new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ }).format(d);
  return `${day}, ${t(start)}–${t(end)}`;
}
