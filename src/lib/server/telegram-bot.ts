import "server-only";
import { createHmac } from "node:crypto";
import { formatEuro, priceLabel } from "@/components/ui/PriceTag";
import { categories } from "@/content/services";
import type { CategoryId, ServiceItem } from "@/content/types";
import { categorySlug, isLocale, localizedPath, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getFaq, getServices, getSettings } from "./content";
import { keyedHash, randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { rateLimit } from "./rate-limit";
import { siteName } from "./site-name";
import { siteUrl } from "./site-url";
import { escapeHtml, telegram, TelegramError, telegramOwner, telegramUpload } from "./telegram-api";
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
type Button = { text: string; style?: "primary" } & ({ callback_data: string } | { url: string });

const LINK_MINUTES = 30;

/** Telegram repeats this value in a header, which proves that a call to our webhook comes from Telegram. */
export const webhookSecret = () => createHmac("sha256", process.env.APP_SECRET ?? "").update("telegram-webhook").digest("hex");

// ——— Switching on (admin panel) ———

/** Tells Telegram where to deliver messages and returns the link that makes its visitor the owner's chat. */
export async function connectBot(): Promise<string> {
  const me = await telegram<{ username: string }>("getMe");
  await telegram("setWebhook", {
    url: `${siteUrl()}/api/telegram`,
    secret_token: webhookSecret(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  await dressBot();
  const code = randomToken(24);
  const data = { username: me.username, enabledAt: new Date(), linkCodeHash: sha256(code), linkExpiresAt: new Date(Date.now() + LINK_MINUTES * 60_000) };
  await db.telegramBot.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  return `https://t.me/${me.username}?start=${code}`;
}

/** Name of the menu, descriptions and picture that people see before they press Start. */
export async function dressBot() {
  const site = await siteName();
  for (const l of [undefined, ...locales]) {
    const t = texts[l ?? "ru"];
    const language_code = l ?? "";
    await telegram("setMyCommands", { commands: [{ command: "menu", description: t.menuCommand }], language_code });
    await telegram("setMyDescription", { description: t.description.replace("{site}", site), language_code });
    await telegram("setMyShortDescription", { short_description: t.about.replace("{site}", site).slice(0, 120), language_code });
  }
  // Decoration only: without it the bot works just the same.
  const picture = await fetch(`${siteUrl()}/images/bot-avatar.jpg`, { signal: AbortSignal.timeout(10_000) })
    .then(async (r) => {
      if (!r.ok) throw new Error(`avatar ${r.status}`);
      await telegramUpload("setMyProfilePhoto", { photo: { type: "static", photo: "attach://avatar" } }, { avatar: await r.blob() });
      return true;
    })
    .catch((e) => (console.error("[telegram] picture:", e instanceof Error ? e.message : e), false));
  return { picture };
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

/** Text is Telegram's HTML; `photo` is a picture from public/ shown above it. */
type Screen = { text: string; buttons: Button[][]; photo?: string };

const icons: Record<CategoryId, string> = { vocal: "🎙", mixing: "🎚", repertoire: "🎵", composition: "🎼", arrangement: "🎹", lyrics: "✍️", fullProduction: "💿" };

/** Cuts before escaping, so that a tag or an entity is never cut in half. */
const clip = (s: string, max: number) => escapeHtml(s.length > max ? `${s.slice(0, max - 1)}…` : s);

const bookButton = (l: Locale, service?: string): Button => ({
  text: texts[l].book,
  url: `${siteUrl()}${localizedPath(l, "booking", service ? { query: { service } } : undefined)}`,
  style: "primary",
});

const isDraft = (services: ServiceItem[]) => services.some((s) => s.price.draft && s.price.type !== "individual");

async function pricesScreen(l: Locale): Promise<Screen> {
  const t = texts[l];
  const [services, dict] = await Promise.all([getServices(), getDictionary(l)]);
  const rows = categories.flatMap((c) => {
    const items = services.filter((s) => s.categoryId === c.id);
    if (!items.length) return [];
    const amounts = items.flatMap((s) => (s.price.type !== "individual" && s.price.amount != null ? [s.price.amount] : []));
    const from = amounts.length ? ` · ${dict.common.from} ${formatEuro(Math.min(...amounts), l)}` : "";
    return [[{ text: `${icons[c.id]} ${c.title[l]}${from}`, callback_data: `cat:${c.id}` }]];
  });
  const note = isDraft(services) ? `\n\n<i>${dict.pricing.draftNote}</i>` : "";
  return { text: `<b>${t.prices}</b>\n\n${t.pricesText}${note}`, buttons: [...rows, menuButton(l)], photo: "/og.jpg" };
}

async function categoryScreen(id: string, l: Locale): Promise<Screen | null> {
  const t = texts[l];
  const [all, dict] = await Promise.all([getServices(), getDictionary(l)]);
  const category = categories.find((c) => c.id === id);
  const items = all.filter((s) => s.categoryId === id);
  if (!category || !items.length) return null;
  const price = (s: ServiceItem) => priceLabel(s.price, dict, l);
  // What is the same for every service is said once, at the top.
  const samePrice = items.every((s) => price(s) === price(items[0]));
  const sameDuration = items.every((s) => s.duration[l] === items[0].duration[l]);
  const head = [
    `${icons[category.id]} <b>${escapeHtml(category.title[l])}</b>`,
    escapeHtml(category.tagline[l]),
    "",
    samePrice && `💶 <b>${escapeHtml(price(items[0]))}</b>`,
    sameDuration && items[0].duration[l] && `🕒 ${escapeHtml(items[0].duration[l])}`,
  ].filter((x) => x !== false && x !== undefined);
  // One service is described in full, several are listed briefly: the website tells the rest.
  const list =
    items.length === 1
      ? clip(items[0].description[l], 1000)
      : items
          .slice(0, 25)
          .map((s) => `• ${clip(s.title[l], 80)}${samePrice ? "" : `: <b>${escapeHtml(price(s))}</b>`}`)
          .join("\n");
  const note = isDraft(items) ? `\n\n<i>${dict.pricing.draftNote}</i>` : "";
  return {
    text: `${head.join("\n").trim()}\n\n${list}${note}`,
    buttons: [
      [bookButton(l, items[0].id)],
      [{ text: t.details, url: `${siteUrl()}${localizedPath(l, "services", { slug: categorySlug(category.id, l) })}` }],
      [{ text: t.allPrices, callback_data: "prices" }, ...menuButton(l)],
    ],
  };
}

/** One screen of the menu, or null for an unknown button (e.g. a question deleted since). */
async function screen(action: string, l: Locale): Promise<Screen | null> {
  const t = texts[l];
  if (action === "menu") {
    return {
      text: t.hello.replace("{site}", escapeHtml(await siteName())),
      photo: "/images/bot-menu.jpg",
      buttons: [
        [{ text: t.book, callback_data: "book", style: "primary" }],
        [{ text: t.prices, callback_data: "prices" }],
        [{ text: t.faq, callback_data: "faq" }, { text: t.contacts, callback_data: "contacts" }],
        [{ text: t.ask, callback_data: "ask" }, { text: t.language, callback_data: "lang" }],
      ],
    };
  }
  if (action === "lang") return { text: chooseLanguage, buttons: languageButtons() };
  if (action === "ask") return { text: t.askText, buttons: [menuButton(l)] };
  if (action === "book") return { text: t.bookText, buttons: [[bookButton(l)], menuButton(l)] };
  if (action === "prices") return pricesScreen(l);
  if (action.startsWith("cat:")) return categoryScreen(action.slice(4), l);
  if (action === "contacts") {
    const s = await getSettings();
    const lines = [
      s.address?.[l] && `🏠 ${escapeHtml(s.address[l])}`,
      s.openingHours?.[l] && `🕒 ${escapeHtml(s.openingHours[l])}`,
      s.phone && `📞 ${escapeHtml(s.phone)}`,
      s.email && `✉️ ${escapeHtml(s.email)}`,
      s.telegram && `✈️ @${escapeHtml(s.telegram)}`,
      s.whatsapp && `🟢 <a href="https://wa.me/${escapeHtml(s.whatsapp)}">WhatsApp</a>`,
      s.instagram && `📷 <a href="https://instagram.com/${escapeHtml(s.instagram)}">Instagram</a>`,
    ].filter(Boolean);
    return { text: `<b>${t.contacts}</b>\n\n${lines.length ? lines.join("\n") : t.contactsEmpty}`, buttons: [[{ text: t.ask, callback_data: "ask" }], menuButton(l)] };
  }
  if (action === "faq" || action.startsWith("faq:")) {
    const faq = await getFaq(l);
    if (action === "faq") {
      // Whole questions would be cut off on a phone's buttons, so the buttons carry numbers.
      const numbers = faq.slice(0, 40).map((f, i) => ({ text: String(i + 1), callback_data: `faq:${f.id}` }));
      const perRow = Math.ceil(numbers.length / Math.ceil(numbers.length / 8)) || 1; // rows of an even length, at most 8
      const rows = Array.from({ length: Math.ceil(numbers.length / perRow) }, (_, r) => numbers.slice(r * perRow, (r + 1) * perRow));
      const list = faq.slice(0, 40).map((f, i) => `<b>${i + 1}.</b> ${clip(f.q, 80)}`).join("\n");
      return { text: `<b>${t.faq}</b>\n\n${faq.length ? `${list}\n\n<i>${t.faqTitle}</i>` : t.faqEmpty}`, buttons: [...rows, menuButton(l)] };
    }
    const f = faq.find((x) => x.id === action.slice(4));
    return f ? { text: `<b>${clip(f.q, 300)}</b>\n\n${clip(f.a, 3000)}`, buttons: [[{ text: `‹ ${t.faq.replace(/^\S+ /, "")}`, callback_data: "faq" }, ...menuButton(l)]] } : null;
  }
  return null;
}

/** A picture is shown as a large link preview: unlike a real photo it can come and go when the message is edited. */
const content = (chatId: string, s: { text: string; buttons?: Button[][]; photo?: string }) => ({
  chat_id: chatId,
  text: s.text,
  parse_mode: "HTML",
  link_preview_options: s.photo ? { url: `${siteUrl()}${s.photo}`, prefer_large_media: true, show_above_text: true } : { is_disabled: true },
  ...(s.buttons ? { reply_markup: { inline_keyboard: s.buttons } } : {}),
});

const send = (chatId: string, text: string, buttons?: Button[][], photo?: string) => telegram<{ message_id: number }>("sendMessage", content(chatId, { text, buttons, photo }));

async function show(chatId: string, s: Screen, editMessageId?: number) {
  if (!editMessageId) return void (await send(chatId, s.text, s.buttons, s.photo));
  try {
    await telegram("editMessageText", { ...content(chatId, s), message_id: editMessageId });
  } catch (e) {
    if (!(e instanceof TelegramError) || e.code !== 400) throw e;
    // The same button twice changes nothing; a message too old to edit is sent anew.
    if (!e.message.includes("not modified")) await send(chatId, s.text, s.buttons, s.photo);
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
    const inOne = m.text && m.text.length <= 3500; // Telegram counts the text without tags
    const first = await send(owner, ownerTexts.question(escapeHtml(fullName(m.from)), m.from?.username, l, inOne ? escapeHtml(m.text!) : undefined));
    const ids = [first.message_id];
    // Voice, files, photos and very long texts are copied as they are.
    if (!inOne) ids.push((await telegram<{ message_id: number }>("copyMessage", { chat_id: owner, from_chat_id: chatId, message_id: m.message_id })).message_id);
    await db.telegramRelay.createMany({ data: ids.map((messageId) => ({ ownerChatId: owner, messageId, chatId })), skipDuplicates: true });
  } catch (e) {
    console.error("[telegram] question not passed on:", e instanceof Error ? e.message : e);
    return void (await send(chatId, t.unavailable, [[bookButton(l)]]));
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
