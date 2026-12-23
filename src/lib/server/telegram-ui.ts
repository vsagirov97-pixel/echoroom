import "server-only";
import { localizedPath, type Locale } from "@/i18n/config";
import { siteUrl } from "./site-url";
import { escapeHtml, telegram, TelegramError } from "./telegram-api";
import { texts } from "./telegram-texts";

/** Building blocks shared by the bot's screens. */

export type Button = { text: string; style?: "primary" | "success" | "danger" } & ({ callback_data: string } | { url: string });
/** Text is Telegram's HTML; `photo` is a picture from public/ shown above it. */
export type Screen = { text: string; buttons: Button[][]; photo?: string };

export const menuButton = (l: Locale): Button[] => [{ text: texts[l].back, callback_data: "menu" }];

/** Cuts before escaping, so that a tag or an entity is never cut in half. */
export const clip = (s: string, max: number) => escapeHtml(s.length > max ? `${s.slice(0, max - 1)}…` : s);

export const siteBooking = (l: Locale, service?: string) => `${siteUrl()}${localizedPath(l, "booking", service ? { query: { service } } : undefined)}`;

export const inRows = <T>(items: T[], perRow: number) => Array.from({ length: Math.ceil(items.length / perRow) }, (_, r) => items.slice(r * perRow, (r + 1) * perRow));

/** A picture is shown as a large link preview: unlike a real photo it can come and go when the message is edited. */
const content = (chatId: string, s: { text: string; buttons?: Button[][]; photo?: string }) => ({
  chat_id: chatId,
  text: s.text,
  parse_mode: "HTML",
  link_preview_options: s.photo ? { url: `${siteUrl()}${s.photo}`, prefer_large_media: true, show_above_text: true } : { is_disabled: true },
  ...(s.buttons ? { reply_markup: { inline_keyboard: s.buttons } } : {}),
});

export const send = (chatId: string, text: string, buttons?: Button[][], photo?: string) => telegram<{ message_id: number }>("sendMessage", content(chatId, { text, buttons, photo }));

export async function show(chatId: string, s: Screen, editMessageId?: number) {
  if (!editMessageId) return void (await send(chatId, s.text, s.buttons, s.photo));
  try {
    await telegram("editMessageText", { ...content(chatId, s), message_id: editMessageId });
  } catch (e) {
    if (!(e instanceof TelegramError) || e.code !== 400) throw e;
    // The same button twice changes nothing; a message too old to edit is sent anew.
    if (!e.message.includes("not modified")) await send(chatId, s.text, s.buttons, s.photo);
  }
}
