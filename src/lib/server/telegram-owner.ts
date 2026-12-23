import "server-only";
import { answerValue, fieldLabels } from "@/components/admin/answers";
import { fmtRange, statusLabel, TZ } from "@/components/admin/labels";
import { statusErrors } from "@/lib/booking-errors";
import { getAvailableSlots, bookableDays, subtractInterval, zonedDateISO } from "@/domain/availability";
import type { Booking } from "@/generated/prisma/client";
import type { BookingStatus } from "@/generated/prisma/enums";
import { loadSnapshot } from "./availability-snapshot";
import { allowedTransitions, changeStatus } from "./bookings";
import { db } from "./db";
import { syncBookingEvent } from "./google-calendar";
import { processOutbox } from "./notify";
import { siteUrl } from "./site-url";
import { escapeHtml } from "./telegram-api";
import { dayLabel, timeLabel } from "./telegram-booking";
import { ownerButtons } from "./telegram-buttons";
import { ownerTexts } from "./telegram-texts";
import { clip, inRows, show, type Button, type Screen } from "./telegram-ui";

/** The owner's side of the bot: requests, the coming sessions and one-tap decisions, moving and cancelling. Only for the linked chat. */

const icon = { NEW: "🆕", IN_REVIEW: "👀", CONFIRMED: "✅", REJECTED: "✖️", CANCELLED: "✖️", COMPLETED: "🏁" } as const;

const PAGE = 8;
const shortFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
/** "24 дек, 16:00" */
const shortWhen = (d: Date) => shortFormat.format(d).replace(".", "");

/** Requests that wait for a decision, then everything confirmed that is still ahead. Each one opens with a tap. */
async function overview(page = 0): Promise<Screen> {
  const waitingWhere = { status: { in: ["NEW", "IN_REVIEW"] as BookingStatus[] }, anonymizedAt: null };
  // Confirmed orders and projects have no time of their own and stay listed until completed.
  const comingWhere = { status: "CONFIRMED" as const, anonymizedAt: null, OR: [{ endsAt: { gt: new Date() } }, { startsAt: null }] };
  const [waitingCount, comingCount] = await Promise.all([db.booking.count({ where: waitingWhere }), db.booking.count({ where: comingWhere })]);
  const pages = Math.max(1, Math.ceil((waitingCount + comingCount) / PAGE));
  const at = Math.min(Math.max(page, 0), pages - 1);
  const skip = at * PAGE;
  const waiting = await db.booking.findMany({ where: waitingWhere, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip, take: PAGE });
  const coming =
    waiting.length < PAGE
      ? await db.booking.findMany({ where: comingWhere, orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }, { id: "asc" }], skip: Math.max(0, skip - waitingCount), take: PAGE - waiting.length })
      : [];
  const turn: Button[] = [
    ...(at > 0 ? [{ text: "‹ Назад", callback_data: `o:list:${at - 1}` }] : []),
    ...(at < pages - 1 ? [{ text: "Дальше ›", callback_data: `o:list:${at + 1}` }] : []),
  ];
  return {
    text: [
      "<b>🗂 Заявки и расписание</b>",
      `🆕 Ждут решения: <b>${waitingCount}</b>\n✅ Подтверждены: <b>${comingCount}</b>`,
      waitingCount + comingCount ? "Нажмите на запись, чтобы посмотреть её, перенести или отменить." : "Пока записей нет.",
    ].join("\n\n"),
    buttons: [
      ...[...waiting, ...coming].map((b): Button[] => [
        { text: `${icon[b.status]} ${[b.startsAt && shortWhen(b.startsAt), b.name, b.serviceTitle].filter(Boolean).join(" · ")}`.slice(0, 60), callback_data: `o:card:${b.id}` },
      ]),
      ...(turn.length ? [turn] : []),
      [{ text: "Открыть админку", url: `${siteUrl()}/admin/bookings` }],
      [{ text: "‹ В меню", callback_data: "menu" }],
    ],
  };
}

/** What the owner is asked to confirm with a second tap. */
const questions = {
  ok: { title: "Подтвердить заявку?", button: "Да, подтвердить", action: "yes", style: "success" },
  no: { title: "Отклонить заявку?", button: "Да, отклонить", action: "nope", style: "danger" },
  cancel: { title: "Отменить запись?", button: "Да, отменить", action: "off", style: "danger" },
} as const;

const clientHears = (b: Booking) =>
  b.telegramChatId ? "Клиент сразу получит сообщение в Telegram." : "Клиенту уйдёт письмо, если почта на сайте подключена. Иначе свяжитесь с ним сами.";

async function card(id: string, opts: { ask?: keyof typeof questions; notice?: string } = {}): Promise<Screen> {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) return { ...(await overview()), text: `⚠️ ${statusErrors.not_found}` };
  const can = allowedTransitions(b.status);
  const answers = Object.entries(b.answers as Record<string, unknown>).filter(([k, v]) => k !== "task" && v !== "" && v != null);
  const task = (b.answers as { task?: string }).task;
  const expired = b.startsAt && ["NEW", "IN_REVIEW"].includes(b.status) && b.holdExpiresAt && b.holdExpiresAt < new Date();
  const back: Button[] = [{ text: "‹ Все заявки", callback_data: "o:list" }];
  const open: Button = { text: ownerTexts.openBooking, url: `${siteUrl()}/admin/bookings/${b.id}` };
  const q = opts.ask && questions[opts.ask];
  const move: Button = { text: "🗓 Перенести", callback_data: `o:day:${b.id}` };
  const buttons: Button[][] = q
    ? [[{ text: q.button, callback_data: `o:${q.action}:${b.id}`, style: q.style }], [{ text: "‹ Назад", callback_data: `o:card:${b.id}` }]]
    : [
        ...(can.includes("CONFIRMED") ? [ownerButtons(b.id), ...(b.startsAt ? [[{ ...move, text: "🗓 Подтвердить на другое время" }]] : [])] : []),
        ...(b.status === "CONFIRMED" ? [[...(b.startsAt ? [move] : []), { text: "Отменить запись", callback_data: `o:cancel:${b.id}`, style: "danger" as const }]] : []),
        [open],
        back,
      ];
  return {
    text: [
      opts.notice && `⚠️ ${escapeHtml(opts.notice)}`,
      `${icon[b.status]} <b>${statusLabel[b.status]} · ${b.publicRef}</b>`,
      [`<b>${escapeHtml(b.serviceTitle)}</b>`, b.startsAt && `🕒 ${escapeHtml(fmtRange(b.startsAt, b.endsAt))}`, expired && "⚠️ Время больше не удерживается за клиентом"].filter(Boolean).join("\n"),
      [`👤 ${escapeHtml(b.name)}`, b.phone && `📞 ${escapeHtml(b.phone)}`, b.email && `✉️ ${escapeHtml(b.email)}`, b.telegramChatId && "✈️ Заявка из Telegram"].filter(Boolean).join("\n"),
      task && `<blockquote>${clip(task, 1500)}</blockquote>`,
      answers.map(([k, v]) => `${escapeHtml(fieldLabels[k] ?? k)} <b>${clip(answerValue(k, v), 300)}</b>`).slice(0, 8).join("\n"),
q && `<b>${q.title}</b>\n${clientHears(b)}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    buttons,
  };
}

// ——— Another time ———

const DAYS_PER_PAGE = 12;
const canMove = (b: Booking) => Boolean(b.startsAt && b.endsAt) && (b.status === "CONFIRMED" || allowedTransitions(b.status).includes("CONFIRMED"));

/** Free times for this very booking: as long as it is, and its own present time doesn't stand in the way. */
async function freeTimes(b: Booking) {
  const { schedule, busy } = await loadSnapshot();
  const own = { start: b.startsAt!, end: b.endsAt! };
  const others = busy.flatMap((x) => subtractInterval(x, own));
  const now = new Date();
  const slotsOn = (dateISO: string) =>
    getAvailableSlots({ dateISO, durationMinutes: (own.end.getTime() - own.start.getTime()) / 60_000, settings: schedule, busy: others, now })
      .map((s) => s.start)
      .filter((s) => s.getTime() !== own.start.getTime());
  return { schedule, now, slotsOn };
}

const moveHead = (b: Booking) => `🗓 <b>Новое время · ${b.publicRef}</b>\n\n<b>${escapeHtml(b.serviceTitle)}</b>\n👤 ${escapeHtml(b.name)}\n🕒 Сейчас: ${escapeHtml(fmtRange(b.startsAt, b.endsAt))}`;
const anyTime = "<i>Здесь только свободное время по расписанию. Любое другое можно поставить в админке.</i>";

async function chooseDay(b: Booking, page: number, notice?: string): Promise<Screen> {
  const { schedule, now, slotsOn } = await freeTimes(b);
  const days = bookableDays(schedule, now).filter((d) => slotsOn(d).length);
  const pages = Math.max(1, Math.ceil(days.length / DAYS_PER_PAGE));
  const at = Math.min(Math.max(page, 0), pages - 1);
  const shown = days.slice(at * DAYS_PER_PAGE, (at + 1) * DAYS_PER_PAGE);
  const turn: Button[] = [
    ...(at > 0 ? [{ text: "‹ Раньше", callback_data: `o:day:${b.id}:${at - 1}` }] : []),
    ...(at < pages - 1 ? [{ text: "Позже ›", callback_data: `o:day:${b.id}:${at + 1}` }] : []),
  ];
  return {
    text: [notice && `⚠️ ${escapeHtml(notice)}`, moveHead(b), `<b>${days.length ? "Выберите дату" : "Свободных дней нет"}</b>\n${anyTime}`].filter(Boolean).join("\n\n"),
    buttons: [
      ...inRows(shown.map((d): Button => ({ text: dayLabel(d, "ru"), callback_data: `o:time:${b.id}:${d}` })), 3),
      ...(turn.length ? [turn] : []),
      [{ text: "Открыть в админке", url: `${siteUrl()}/admin/bookings/${b.id}` }],
      [{ text: "‹ К записи", callback_data: `o:card:${b.id}` }],
    ],
  };
}

async function chooseTime(b: Booking, day: string): Promise<Screen> {
  const { schedule, slotsOn } = await freeTimes(b);
  const slots = /^\d{4}-\d{2}-\d{2}$/.test(day) ? slotsOn(day) : [];
  if (!slots.length) return chooseDay(b, 0, "В этот день свободного времени уже нет.");
  return {
    text: `${moveHead(b)}\n📅 Новый день: ${escapeHtml(dayLabel(day, "ru"))}\n\n<b>Выберите время</b>`,
    buttons: [
      ...inRows(slots.slice(0, 80).map((s): Button => ({ text: timeLabel(s.toISOString(), schedule.timezone), callback_data: `o:at:${b.id}:${s.getTime() / 60_000}` })), 4),
      [{ text: "‹ Другой день", callback_data: `o:day:${b.id}` }],
    ],
  };
}

const newEnd = (b: Booking, start: Date) => new Date(start.getTime() + b.endsAt!.getTime() - b.startsAt!.getTime());

async function askMove(b: Booking, start: Date): Promise<Screen> {
  const { schedule } = await freeTimes(b);
  return {
    text: `${moveHead(b)}\n➡️ Будет: <b>${escapeHtml(fmtRange(start, newEnd(b, start)))}</b>\n\n<b>${b.status === "CONFIRMED" ? "Перенести запись?" : "Подтвердить заявку на это время?"}</b>\n${clientHears(b)}`,
    buttons: [
      [{ text: b.status === "CONFIRMED" ? "Да, перенести" : "Да, подтвердить", callback_data: `o:move:${b.id}:${start.getTime() / 60_000}`, style: "success" }],
      [{ text: "‹ Другое время", callback_data: `o:time:${b.id}:${zonedDateISO(start, schedule.timezone)}` }],
      [{ text: "‹ К записи", callback_data: `o:card:${b.id}` }],
    ],
  };
}

// ——— Actions ———

/** Changes the request, shows the result, tells the client and mirrors it in the calendar. */
async function decide(chatId: string, id: string, to: "CONFIRMED" | "REJECTED" | "CANCELLED", editId?: number, newStart?: Date) {
  const res = await changeStatus({ bookingId: id, to, byUserId: null, notifyClient: true, newStart: newStart?.toISOString() });
  const b = await db.booking.findUnique({ where: { id } });
  // "Same time" after a move is a double tap: the first one has already done it.
  const failed = !res.ok && res.error !== "same_time" ? statusErrors[res.error] : undefined;
  await show(chatId, failed && newStart && b && canMove(b) ? await chooseDay(b, 0, failed) : await card(id, { notice: failed }), editId);
  if (!res.ok) return;
  await processOutbox(5).catch((e) => console.error("[outbox]", e));
  if (b) await syncBookingEvent(b, to);
}

/** Buttons "o:<what>:<id>[:<value>]". The caller has checked that this is the owner's chat. */
export async function ownerAction(chatId: string, action: string, editId?: number) {
  const [, what, id = "", value = ""] = action.split(":");
  if (what === "list") return show(chatId, await overview(Number(id) || 0), editId);
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) return show(chatId, await card(id), editId);

  // Old messages keep their buttons, so each one is checked against the request as it is now.
  const can = allowedTransitions(b.status);
  if (what === "ok" && can.includes("CONFIRMED")) return show(chatId, await card(id, { ask: "ok" }), editId);
  if (what === "no" && can.includes("REJECTED")) return show(chatId, await card(id, { ask: "no" }), editId);
  if (what === "cancel" && can.includes("CANCELLED")) return show(chatId, await card(id, { ask: "cancel" }), editId);
  if (what === "yes" && can.includes("CONFIRMED")) return decide(chatId, id, "CONFIRMED", editId);
  if (what === "nope" && can.includes("REJECTED")) return decide(chatId, id, "REJECTED", editId);
  if (what === "off" && can.includes("CANCELLED")) return decide(chatId, id, "CANCELLED", editId);
  if (canMove(b)) {
    if (what === "day") return show(chatId, await chooseDay(b, Number(value) || 0), editId);
    if (what === "time") return show(chatId, await chooseTime(b, value), editId);
    if ((what === "at" || what === "move") && /^\d{1,9}$/.test(value)) {
      const start = new Date(Number(value) * 60_000);
      return what === "at" ? show(chatId, await askMove(b, start), editId) : decide(chatId, id, "CONFIRMED", editId, start);
    }
  }
  return show(chatId, await card(id), editId);
}
