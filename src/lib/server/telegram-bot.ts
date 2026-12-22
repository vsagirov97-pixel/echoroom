import "server-only";
import { createHmac } from "node:crypto";
import { priceLabel } from "@/components/ui/PriceTag";
import { isLocale, localizedPath, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getFaq, getServices, getSettings } from "./content";
import { keyedHash, randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { rateLimit } from "./rate-limit";
import { siteName } from "./site-name";
import { siteUrl } from "./site-url";
import { telegram, TelegramError, telegramOwner } from "./telegram-api";
import { chooseLanguage, languageNames, ownerTexts, texts } from "./telegram-texts";

/**
 * The studio's Telegram bot: answers clients from the site's own content (prices, FAQ, contacts) and
 * passes free-form questions to the owner, whose replies go back to the client.
 * Telegram delivers messages to POST /api/telegram. Texts of messages are never stored.
 */

type Chat = { id: number; type: string };
type Message = {
  message_id: number;
  chat: Chat;
  from?: { first_name?: string; last_name?: string; username?: string; language_code?: string };
  text?: string;
  reply_to_message?: { message_id: number };
};
export type Update = {
  message?: Message;
  callback_query?: { id: string; data?: string; from: NonNullable<Message["from"]>; message?: { message_id: number; chat: Chat } };
};
type Button = { text: string; callback_data: string } | { text: string; url: string };

const LINK_MINUTES = 30;
const MAX_TEXT = 4000; // Telegram's own limit is 4096

/** Telegram repeats this value in a header, which proves that a call to our webhook comes from Telegram. */
export const webhookSecret = () => createHmac("sha256", process.env.APP_SECRET ?? "").update("telegram-webhook").digest("hex");

// ——— Switching on (admin panel) ———

/** Tells Telegram where to deliver messages and returns the link that makes its visitor the owner's chat. */
export async function connectBot(): Promise<string> {
  const site = await siteName();
  const me = await telegram<{ username: string }>("getMe");
  await telegram("setWebhook", {
    url: `${siteUrl()}/api/telegram`,
    secret_token: webhookSecret(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  for (const l of [undefined, ...locales]) {
    const t = texts[l ?? "ru"];
    const language_code = l ?? "";
    await telegram("setMyCommands", { commands: [{ command: "menu", description: t.menuCommand }], language_code });
    await telegram("setMyDescription", { description: t.description.replace("{site}", site), language_code });
  }
  const code = randomToken(24);
  const data = { username: me.username, enabledAt: new Date(), linkCodeHash: sha256(code), linkExpiresAt: new Date(Date.now() + LINK_MINUTES * 60_000) };
  await db.telegramBot.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  return `https://t.me/${me.username}?start=${code}`;
}

/** The bot stops answering; the owner's chat stays linked only until the next connection. */
export async function disconnectBot() {
  await telegram("deleteWebhook").catch((e) => console.error("[telegram]", e)); // a revoked token must not block this
  await db.telegramBot.updateMany({ data: { enabledAt: null, ownerChatId: null, ownerName: null, linkCodeHash: null, linkExpiresAt: null } });
}

async function linkOwner(code: string, m: Message): Promise<boolean> {
  const chatId = String(m.chat.id);
  const { count } = await db.telegramBot.updateMany({
    where: { id: 1, linkCodeHash: sha256(code), linkExpiresAt: { gt: new Date() } },
    data: { ownerChatId: chatId, ownerName: fullName(m.from), linkCodeHash: null, linkExpiresAt: null },
  });
  if (!count) return false;
  // Requests that could not be delivered to the previous chat go to this one; old test messages are pointless.
  const unsent = { channel: "TELEGRAM" as const, status: { not: "SENT" as const } };
  await db.outboxMessage.deleteMany({ where: { ...unsent, kind: "test" } });
  await db.outboxMessage.updateMany({ where: unsent, data: { recipient: chatId } });
  return true;
}

// ——— Messages ———

const fullName = (f: Message["from"]) => [f?.first_name, f?.last_name].filter(Boolean).join(" ").slice(0, 100) || "без имени";

async function chatLocale(chatId: string, code?: string): Promise<{ locale: Locale; chosen: boolean }> {
  const saved = (await db.telegramChat.findUnique({ where: { id: chatId } }))?.locale;
  if (isLocale(saved)) return { locale: saved, chosen: true };
  const guess = code?.slice(0, 2);
  return { locale: isLocale(guess) ? guess : "ru", chosen: false };
}

const menuButton = (l: Locale): Button[] => [{ text: texts[l].back, callback_data: "menu" }];
const languageButtons = (): Button[][] => [locales.map((l) => ({ text: languageNames[l], callback_data: `lang:${l}` }))];
const bookUrl = (l: Locale) => `${siteUrl()}${localizedPath(l, "booking")}`;

type Screen = { text: string; buttons: Button[][] };

/** One screen of the menu, or null for an unknown button (e.g. a question deleted since). */
async function screen(action: string, l: Locale): Promise<Screen | null> {
  const t = texts[l];
  if (action === "menu") {
    return {
      text: t.hello.replace("{site}", await siteName()),
      buttons: [
        [{ text: t.prices, callback_data: "prices" }],
        [{ text: t.book, callback_data: "book" }],
        [{ text: t.faq, callback_data: "faq" }, { text: t.contacts, callback_data: "contacts" }],
        [{ text: t.ask, callback_data: "ask" }, { text: t.language, callback_data: "lang" }],
      ],
    };
  }
  if (action === "lang") return { text: chooseLanguage, buttons: languageButtons() };
  if (action === "ask") return { text: t.askText, buttons: [menuButton(l)] };
  if (action === "book") return { text: t.bookText, buttons: [[{ text: t.book, url: bookUrl(l) }], menuButton(l)] };
  if (action === "prices") {
    const [services, dict] = await Promise.all([getServices(), getDictionary(l)]);
    const lines = services.map((s) => `${s.title[l]}: ${priceLabel(s.price, dict, l)}`);
    const note = services.some((s) => s.price.draft && s.price.type !== "individual") ? `\n\n${dict.pricing.draftNote}` : "";
    return { text: `${lines.join("\n")}${note}`, buttons: [[{ text: t.book, url: bookUrl(l) }], menuButton(l)] };
  }
  if (action === "contacts") {
    const s = await getSettings();
    const lines = [
      s.phone && `${t.phone}: ${s.phone}`,
      s.email && `Email: ${s.email}`,
      s.telegram && `Telegram: @${s.telegram}`,
      s.whatsapp && `WhatsApp: https://wa.me/${s.whatsapp}`,
      s.instagram && `Instagram: https://instagram.com/${s.instagram}`,
      s.address?.[l] && `${t.address}: ${s.address[l]}`,
      s.openingHours?.[l] && `${t.hours}: ${s.openingHours[l]}`,
    ].filter(Boolean);
    return { text: lines.length ? lines.join("\n") : t.contactsEmpty, buttons: [menuButton(l)] };
  }
  if (action === "faq" || action.startsWith("faq:")) {
    const faq = await getFaq(l);
    if (action === "faq") {
      // Whole questions would be cut off on a phone's buttons, so the buttons carry numbers.
      const numbers = faq.map((f, i) => ({ text: String(i + 1), callback_data: `faq:${f.id}` }));
      const rows = Array.from({ length: Math.ceil(numbers.length / 5) }, (_, r) => numbers.slice(r * 5, r * 5 + 5));
      const list = faq.map((f, i) => `${i + 1}. ${f.q}`).join("\n");
      return { text: faq.length ? `${t.faqTitle}\n\n${list}` : t.faqEmpty, buttons: [...rows, menuButton(l)] };
    }
    const f = faq.find((x) => x.id === action.slice(4));
    return f ? { text: `${f.q}\n\n${f.a}`, buttons: [[{ text: t.faq, callback_data: "faq" }], menuButton(l)] } : null;
  }
  return null;
}

const send = (chatId: string, text: string, buttons?: Button[][]) =>
  telegram<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, MAX_TEXT),
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });

async function show(chatId: string, s: Screen, editMessageId?: number) {
  if (!editMessageId) return void (await send(chatId, s.text, s.buttons));
  try {
    await telegram("editMessageText", {
      chat_id: chatId,
      message_id: editMessageId,
      text: s.text.slice(0, MAX_TEXT),
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: s.buttons },
    });
  } catch (e) {
    if (!(e instanceof TelegramError) || e.code !== 400) throw e;
    // The same button twice changes nothing; a message too old to edit is sent anew.
    if (!e.message.includes("not modified")) await send(chatId, s.text, s.buttons);
  }
}

/** Client → owner. Remembers which client the message came from. */
async function passToOwner(m: Message, chatId: string, l: Locale) {
  const t = texts[l];
  const key = keyedHash(chatId);
  const allowed = (await rateLimit(`tg:ask:${key}`, 15, 3600)) && (await rateLimit("tg:ask:all", 200, 3600));
  if (!allowed) return void ((await rateLimit(`tg:many:${key}`, 1, 600)) && (await send(chatId, t.tooMany)));

  const owner = await telegramOwner();
  try {
    if (!owner) throw new Error("no owner chat is linked");
    const header = ownerTexts.question(fullName(m.from), m.from?.username, l);
    const inOne = m.text && m.text.length + header.length < MAX_TEXT - 2;
    const first = await send(owner, inOne ? `${header}\n\n${m.text}` : header);
    const ids = [first.message_id];
    // Voice, files, photos and very long texts are copied as they are.
    if (!inOne) ids.push((await telegram<{ message_id: number }>("copyMessage", { chat_id: owner, from_chat_id: chatId, message_id: m.message_id })).message_id);
    await db.telegramRelay.createMany({ data: ids.map((messageId) => ({ ownerChatId: owner, messageId, chatId })), skipDuplicates: true });
  } catch (e) {
    console.error("[telegram] question not passed on:", e instanceof Error ? e.message : e);
    return void (await send(chatId, t.unavailable, [[{ text: t.book, url: bookUrl(l) }]]));
  }
  // One confirmation for a question typed in several messages.
  if (await rateLimit(`tg:ack:${key}`, 1, 600)) await send(chatId, t.sent, [menuButton(l)]);
}

/** Owner → client: only as a reply to the client's message. */
async function passToClient(m: Message, owner: string) {
  if (!m.reply_to_message) return void (await send(owner, ownerTexts.howToReply));
  const relay = await db.telegramRelay.findUnique({ where: { ownerChatId_messageId: { ownerChatId: owner, messageId: m.reply_to_message.message_id } } });
  if (!relay) return void (await send(owner, ownerTexts.unknown));
  try {
    await telegram("copyMessage", { chat_id: relay.chatId, from_chat_id: owner, message_id: m.message_id });
  } catch (e) {
    return void (await send(owner, e instanceof TelegramError && e.code === 403 ? ownerTexts.blocked : ownerTexts.failed));
  }
  await send(owner, ownerTexts.delivered);
}

export async function handleUpdate(u: Update) {
  const chat = u.message?.chat ?? u.callback_query?.message?.chat;
  if (!chat) return;
  const chatId = String(chat.id);
  const owner = await telegramOwner();
  if (chat.type !== "private" && chatId !== owner) return; // the bot doesn't talk in other people's groups
  if (!(await rateLimit(`tg:all:${keyedHash(chatId)}`, 40, 60))) return;

  if (u.callback_query) {
    const q = u.callback_query;
    await telegram("answerCallbackQuery", { callback_query_id: q.id }).catch(() => undefined); // stops the button's spinner
    let action = q.data ?? "menu";
    let { locale } = await chatLocale(chatId, q.from.language_code);
    const picked = action.startsWith("lang:") ? action.slice(5) : undefined;
    if (isLocale(picked)) {
      locale = picked;
      action = "menu";
      await db.telegramChat.upsert({ where: { id: chatId }, update: { locale }, create: { id: chatId, locale } });
    }
    const s = (await screen(action, locale)) ?? (await screen("menu", locale));
    if (s) await show(chatId, s, q.message?.message_id);
    return;
  }

  const m = u.message!;
  const command = m.text?.match(/^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/);
  if (command?.[1] === "start" && command[2]) {
    return void (await send(chatId, (await linkOwner(command[2], m)) ? ownerTexts.linked : ownerTexts.badCode));
  }
  const { locale, chosen } = await chatLocale(chatId, m.from?.language_code);
  if (command) return void (await show(chatId, (await screen(chosen ? "menu" : "lang", locale))!));
  if (chatId === owner) return passToClient(m, owner);
  return passToOwner(m, chatId, locale);
}
