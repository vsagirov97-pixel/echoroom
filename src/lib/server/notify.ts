import "server-only";
import { after, connection } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import type { Prisma } from "@/generated/prisma/client";
import { isLocale } from "@/i18n/config";
import { db } from "./db";
import { siteUrl } from "./site-url";
import { ownerButtons } from "./telegram-buttons";
import { escapeHtml, telegram, telegramToken } from "./telegram-api";
import { bookingTexts, ownerTexts } from "./telegram-texts";

/**
 * Outbox pattern: messages are written in the SAME transaction as the booking, then
 * delivered separately with retries. A mail outage can never lose a request or break the form.
 *
 * Channels are optional and configured by environment variables (server-side only):
 *   Email:    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM, OWNER_NOTIFY_EMAIL
 *   Telegram: TELEGRAM_BOT_TOKEN; the owner's chat is linked in Admin → Integrations (see telegram-bot.ts)
 * When a channel isn't configured, its messages are marked SKIPPED and shown in the admin panel.
 */

type Tx = Prisma.TransactionClient;
type NewMessage = { channel: "EMAIL" | "TELEGRAM"; kind: string; bookingId?: string; recipient: string; subject?: string; body: string };

export const channels = {
  email: () => Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM),
  telegram: () => Boolean(telegramToken()),
};

export const ownerEmail = () => process.env.OWNER_NOTIFY_EMAIL || null;

export async function enqueue(tx: Tx, messages: NewMessage[]) {
  if (messages.length) await tx.outboxMessage.createMany({ data: messages });
}

const MAX_ATTEMPTS = 6;
const backoffMinutes = (attempt: number) => Math.min(60, 2 ** attempt); // 2, 4, 8, 16, 32, 60

let transport: Transporter | null = null;
function mailer() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    // A mail server that hangs must give up well before the 30 s transaction in processOutbox.
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  return transport;
}

/** Buttons under a message about a request: decisions for the owner, "my requests" for a client. */
async function telegramButtons(m: { kind?: string; bookingId?: string | null }) {
  if (!m.bookingId) return undefined;
  if (m.kind?.endsWith(".client")) {
    const b = await db.booking.findUnique({ where: { id: m.bookingId }, select: { locale: true } });
    return [[{ text: bookingTexts[isLocale(b?.locale) ? b.locale : "ru"].mine, callback_data: "my" }]];
  }
  return [ownerButtons(m.bookingId), [{ text: ownerTexts.openBooking, url: `${siteUrl()}/admin/bookings/${m.bookingId}` }]];
}

async function deliver(m: { channel: string; kind?: string; bookingId?: string | null; recipient: string; subject: string | null; body: string }) {
  if (m.channel === "EMAIL") {
    await mailer().sendMail({ from: process.env.MAIL_FROM, to: m.recipient, subject: m.subject ?? "", text: m.body });
    return;
  }
  // The first line is the heading; a request gets a button that opens it in the admin panel.
  const [title, ...rest] = escapeHtml(m.body).split("\n");
  const buttons = await telegramButtons(m);
  const sent = await telegram<{ message_id: number }>("sendMessage", {
    chat_id: m.recipient,
    text: [`<b>${title}</b>`, ...rest].join("\n"),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
  // A reply to a request that came from the bot goes to its client. A failure here must not send the message twice.
  if (m.bookingId && m.kind === "booking.created.owner") {
    const b = await db.booking.findUnique({ where: { id: m.bookingId }, select: { telegramChatId: true } }).catch(() => null);
    if (b?.telegramChatId) {
      await db.telegramRelay
        .createMany({ data: [{ ownerChatId: m.recipient, messageId: sent.message_id, chatId: b.telegramChatId }], skipDuplicates: true })
        .catch((e) => console.error("[telegram] relay", e));
    }
  }
}

/**
 * Sends one email right away, bypassing the outbox: for messages whose text must not be stored
 * or shown in Admin → Notifications (password reset links).
 */
export async function sendDirect(recipient: string, subject: string, body: string) {
  await deliver({ channel: "EMAIL", recipient, subject, body });
}

/**
 * Deliver due messages. Safe to run concurrently: each message is claimed with
 * FOR UPDATE SKIP LOCKED, so two workers never send the same message twice.
 */
export async function processOutbox(limit = 20) {
  const result = { sent: 0, failed: 0, skipped: 0 };
  for (let i = 0; i < limit; i++) {
    const done = await db.$transaction(async (tx) => {
      const [m] = await tx.$queryRaw<{ id: string; kind: string; bookingId: string | null; channel: string; recipient: string; subject: string | null; body: string; attempts: number }[]>`
        SELECT "id", "kind", "bookingId", "channel", "recipient", "subject", "body", "attempts" FROM "OutboxMessage"
        WHERE "status" = 'PENDING' AND "nextAttemptAt" <= now()
        ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
      if (!m) return false;
      const configured = m.channel === "EMAIL" ? channels.email() : channels.telegram();
      if (!configured) {
        await tx.outboxMessage.update({ where: { id: m.id }, data: { status: "SKIPPED", lastError: "channel not configured" } });
        result.skipped++;
        return true;
      }
      try {
        await deliver(m);
        await tx.outboxMessage.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), attempts: m.attempts + 1, lastError: null } });
        result.sent++;
      } catch (e) {
        const attempts = m.attempts + 1;
        await tx.outboxMessage.update({
          where: { id: m.id },
          data: {
            attempts,
            lastError: String(e instanceof Error ? e.message : e).slice(0, 500),
            status: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
            nextAttemptAt: new Date(Date.now() + backoffMinutes(attempts) * 60_000),
          },
        });
        result.failed++;
      }
      return true;
    }, { timeout: 30_000 }); // delivery happens while the row is locked; SMTP/Telegram time out first
    if (!done) break;
  }
  return result;
}

/**
 * Delivers whatever is due after the current response has been sent. Called from admin pages, so retries
 * don't wait for the scheduler (which may run only once a day on a free hosting plan).
 */
export async function deliverDueLater() {
  // Only for a real visit: while Next prefetches a page for the menu, network calls are refused
  // and a message picked up there would be put off until the next retry.
  await connection();
  after(() => processOutbox().catch((e) => console.error("[outbox]", e)));
}

/** Messages worth resending in bulk: recent ones only — nobody needs a "request received" email a month later. */
export const RESEND_DAYS = 7;
export const unsentWhere = () => {
  const ready = [...(channels.email() ? (["EMAIL"] as const) : []), ...(channels.telegram() ? (["TELEGRAM"] as const) : [])];
  return { status: { in: ["FAILED" as const, "SKIPPED" as const] }, channel: { in: ready }, createdAt: { gte: new Date(Date.now() - RESEND_DAYS * 86_400_000) } };
};
