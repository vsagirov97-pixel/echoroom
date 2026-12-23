import "server-only";
import { answerValue, fieldLabels } from "@/components/admin/answers";
import { fmtRange, statusLabel } from "@/components/admin/labels";
import { statusErrors } from "@/lib/booking-errors";
import { allowedTransitions, changeStatus } from "./bookings";
import { db } from "./db";
import { syncBookingEvent } from "./google-calendar";
import { processOutbox } from "./notify";
import { siteUrl } from "./site-url";
import { escapeHtml } from "./telegram-api";
import { ownerButtons } from "./telegram-buttons";
import { ownerTexts } from "./telegram-texts";
import { clip, show, type Button, type Screen } from "./telegram-ui";

/** The owner's side of the bot: requests, the coming sessions and one-tap decisions. Only for the linked chat. */

const icon = { NEW: "🆕", IN_REVIEW: "👀", CONFIRMED: "✅", REJECTED: "✖️", CANCELLED: "✖️", COMPLETED: "🏁" } as const;

async function overview(): Promise<Screen> {
  const [waiting, count, coming] = await Promise.all([
    db.booking.findMany({ where: { status: { in: ["NEW", "IN_REVIEW"] }, anonymizedAt: null }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.booking.count({ where: { status: { in: ["NEW", "IN_REVIEW"] }, anonymizedAt: null } }),
    db.booking.findMany({ where: { status: "CONFIRMED", endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" }, take: 8 }),
  ]);
  const sessions = coming.map((b) => `🕒 <b>${escapeHtml(fmtRange(b.startsAt, b.endsAt))}</b>\n${escapeHtml(b.serviceTitle)} · ${escapeHtml(b.name)}`);
  return {
    text: [
      "<b>🗂 Заявки и расписание</b>",
      count ? `Ждут решения: <b>${count}</b>${count > waiting.length ? ` (показаны последние ${waiting.length})` : ""}` : "Новых заявок нет.",
      `<b>Ближайшие записи</b>\n\n${sessions.length ? sessions.join("\n\n") : "Пока ничего не подтверждено."}`,
    ].join("\n\n"),
    buttons: [
      ...waiting.map((b): Button[] => [{ text: `${icon[b.status]} ${b.serviceTitle} · ${b.name}`.slice(0, 60), callback_data: `o:card:${b.id}` }]),
      [{ text: "Открыть админку", url: `${siteUrl()}/admin/bookings` }],
      [{ text: "‹ В меню", callback_data: "menu" }],
    ],
  };
}

async function card(id: string, opts: { ask?: "ok" | "no"; notice?: string } = {}): Promise<Screen> {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) return { ...(await overview()), text: `⚠️ ${statusErrors.not_found}` };
  const can = allowedTransitions(b.status);
  const answers = Object.entries(b.answers as Record<string, unknown>).filter(([k, v]) => k !== "task" && v !== "" && v != null);
  const task = (b.answers as { task?: string }).task;
  const expired = b.startsAt && ["NEW", "IN_REVIEW"].includes(b.status) && b.holdExpiresAt && b.holdExpiresAt < new Date();
  const back: Button[] = [{ text: "‹ Все заявки", callback_data: "o:list" }];
  const open: Button = { text: ownerTexts.openBooking, url: `${siteUrl()}/admin/bookings/${b.id}` };
  const buttons: Button[][] = opts.ask
    ? [
        opts.ask === "ok"
          ? [{ text: "Да, подтвердить", callback_data: `o:yes:${b.id}`, style: "success" }]
          : [{ text: "Да, отклонить", callback_data: `o:nope:${b.id}`, style: "danger" }],
        [{ text: "‹ Назад", callback_data: `o:card:${b.id}` }],
      ]
    : [...(can.includes("CONFIRMED") ? [ownerButtons(b.id)] : []), [open], back];
  return {
    text: [
      opts.notice && `⚠️ ${escapeHtml(opts.notice)}`,
      `${icon[b.status]} <b>${statusLabel[b.status]} · ${b.publicRef}</b>`,
      [`<b>${escapeHtml(b.serviceTitle)}</b>`, b.startsAt && `🕒 ${escapeHtml(fmtRange(b.startsAt, b.endsAt))}`, expired && "⚠️ Время больше не удерживается за клиентом"].filter(Boolean).join("\n"),
      [`👤 ${escapeHtml(b.name)}`, b.phone && `📞 ${escapeHtml(b.phone)}`, b.email && `✉️ ${escapeHtml(b.email)}`, b.telegramChatId && "✈️ Заявка из Telegram"].filter(Boolean).join("\n"),
      task && `<blockquote>${clip(task, 1500)}</blockquote>`,
      answers.map(([k, v]) => `${escapeHtml(fieldLabels[k] ?? k)} <b>${clip(answerValue(k, v), 300)}</b>`).slice(0, 8).join("\n"),
      opts.ask && `<b>${opts.ask === "ok" ? "Подтвердить заявку?" : "Отклонить заявку?"}</b>\n${b.telegramChatId ? "Клиент сразу получит сообщение в Telegram." : "Клиенту уйдёт письмо, если почта на сайте подключена. Иначе свяжитесь с ним сами."}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    buttons,
  };
}

/** Buttons "o:<what>:<id>". The caller has checked that this is the owner's chat. */
export async function ownerAction(chatId: string, action: string, editId?: number) {
  const [, what, id = ""] = action.split(":");
  if (what === "ok" || what === "no") return show(chatId, await card(id, { ask: what }), editId);
  if (what === "card") return show(chatId, await card(id), editId);
  if (what !== "yes" && what !== "nope") return show(chatId, await overview(), editId);

  const to = what === "yes" ? "CONFIRMED" : "REJECTED";
  // Old messages keep their buttons: "confirm" on a confirmed request would mean "move" to changeStatus.
  const before = await db.booking.findUnique({ where: { id }, select: { status: true } });
  if (before && !allowedTransitions(before.status).includes(to)) return show(chatId, await card(id), editId);
  const res = await changeStatus({ bookingId: id, to, byUserId: null, notifyClient: true });
  await show(chatId, await card(id, res.ok ? {} : { notice: statusErrors[res.error] }), editId);
  if (!res.ok) return;
  await processOutbox(5).catch((e) => console.error("[outbox]", e));
  const b = await db.booking.findUnique({ where: { id } });
  if (b) await syncBookingEvent(b, to);
}
