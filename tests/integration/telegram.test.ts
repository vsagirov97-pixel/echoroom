/**
 * Telegram bot with Telegram's HTTP API simulated: what we send and how we react.
 * The live exchange with Telegram is NOT covered here.
 */
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
vi.mock("next/root-params", () => ({ lang: async () => "ru" }));

import { db } from "@/lib/server/db";
import { connectBot, handleUpdate } from "@/lib/server/telegram-bot";
import { texts, ownerTexts } from "@/lib/server/telegram-texts";
import { locales } from "@/i18n/config";
import { getFaq, getServices } from "@/lib/server/content";

process.env.APP_SECRET ??= "integration-test-secret-0123456789abcdef";
process.env.TELEGRAM_BOT_TOKEN = "123:test";

const OWNER = 88001;
const CLIENT = 88002;
type Call = { method: string; p: Record<string, unknown> };
let calls: Call[] = [];
let nextId = 1000;
let refuse: ((c: Call) => [number, string] | undefined) | undefined;

const to = (id: number) => calls.filter((c) => String(c.p.chat_id) === String(id));
const said = (id: number) => to(id).map((c) => String(c.p.text ?? c.method));
const msg = (id: number, text: string | undefined, extra: Record<string, unknown> = {}) =>
  handleUpdate({ message: { message_id: 7, chat: { id, type: "private" }, from: { first_name: "Анна", username: "anna", language_code: "ru" }, text, ...extra } });
const press = (id: number, data: string) => handleUpdate({ callback_query: { id: "q", data, from: { language_code: "ru" }, message: { message_id: 9, chat: { id, type: "private" } } } });

async function clean() {
  await db.telegramBot.deleteMany();
  await db.telegramChat.deleteMany({ where: { id: { startsWith: "8800" } } });
  await db.telegramRelay.deleteMany({ where: { ownerChatId: { startsWith: "8800" } } });
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "tg:" } } });
}
const link = async () => {
  const url = new URL(await connectBot());
  await msg(OWNER, `/start ${url.searchParams.get("start")}`);
  calls = [];
  return url.searchParams.get("start")!;
};

beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/images/bot-avatar.jpg")) return new Response("jpeg");
    const c = { method: url.split("/").pop()!, p: init.body instanceof FormData ? {} : (JSON.parse(String(init.body)) as Record<string, unknown>) };
    calls.push(c);
    const no = refuse?.(c);
    if (no) return Response.json({ ok: false, description: no[1] }, { status: no[0] });
    return Response.json({ ok: true, result: c.method === "getMe" ? { username: "test_bot" } : { message_id: nextId++ } });
  });
});
beforeEach(async () => {
  await clean();
  calls = [];
  refuse = undefined;
});
afterAll(async () => {
  await clean();
  vi.unstubAllGlobals();
});

/** Only tags Telegram knows, each closed in order: otherwise it refuses the whole message. */
function expectValidHtml(text: string) {
  const open: string[] = [];
  for (const [, slash, tag] of text.matchAll(/<(\/?)([^\s>]+)[^>]*>/g)) {
    expect(["b", "i", "a", "blockquote"]).toContain(tag);
    if (slash) expect(open.pop()).toBe(tag);
    else open.push(tag);
  }
  expect(open).toEqual([]);
  expect(text.replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt|quot);/g, "")).not.toMatch(/[<>&]/);
}

it("keeps a client's own symbols from breaking the message", async () => {
  await link();
  await msg(CLIENT, "a < b && <script>x</script>");
  const text = said(OWNER)[0];
  expectValidHtml(text);
  expect(text).toContain("a &lt; b &amp;&amp; &lt;script&gt;");
});

it("links the owner with a one-time code only", async () => {
  const code = await link();
  expect((await db.telegramBot.findUnique({ where: { id: 1 } }))?.ownerChatId).toBe(String(OWNER));
  await msg(CLIENT, `/start ${code}`); // used already
  await msg(CLIENT, "/start wrong");
  expect(said(CLIENT)).toEqual([ownerTexts.badCode, ownerTexts.badCode]);
  await connectBot();
  await db.telegramBot.update({ where: { id: 1 }, data: { linkExpiresAt: new Date(Date.now() - 1000) } });
  expect((await db.telegramBot.findUnique({ where: { id: 1 } }))?.ownerChatId).toBe(String(OWNER));
});

it("shows every screen in every language, within Telegram's limits", async () => {
  const services = await getServices();
  for (const l of locales) {
    await press(CLIENT, `lang:${l}`);
    const faq = await getFaq(l);
    const cats = [...new Set(services.map((s) => s.categoryId))];
    for (const a of ["prices", ...cats.map((c) => `cat:${c}`), "book", "faq", "contacts", "ask", "lang", ...faq.map((f) => `faq:${f.id}`)]) {
      calls = [];
      await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "tg:" } } });
      await press(CLIENT, a);
      const shown = to(CLIENT).at(-1)!;
      const text = String(shown.p.text);
      expect(text.length).toBeGreaterThan(5);
      expect(text.length).toBeLessThanOrEqual(4096);
      expectValidHtml(text);
      expect(text).not.toMatch(/\bundefined\b|\bnull\b|\{/);
      const buttons = (shown.p.reply_markup as { inline_keyboard: { callback_data?: string }[][] }).inline_keyboard.flat();
      for (const b of buttons) expect(Buffer.byteLength(b.callback_data ?? "")).toBeLessThanOrEqual(64);
      const inCategory = services.filter((s) => a === `cat:${s.categoryId}`);
      if (inCategory.length > 1) for (const s of inCategory) expect(text).toContain(s.title[l]);
    }
  }
});

it("asks for a language first, then goes straight to the menu; a stale button leads to the menu", async () => {
  await msg(CLIENT, "/start");
  expect(said(CLIENT)[0]).toContain("Choose a language");
  await press(CLIENT, "lang:en");
  calls = [];
  await msg(CLIENT, "/menu");
  await press(CLIENT, "faq:deleted");
  for (const s of said(CLIENT)) expect(s).toMatch(/studio<\/b>/);
});

it("passes a question to the owner and the reply back, never to anyone else", async () => {
  await link();
  await msg(CLIENT, "Можно прийти с другом?");
  await msg(CLIENT, "И ещё вопрос");
  expect(said(OWNER)[0]).toMatch(/<b>Анна<\/b> @anna[\s\S]*Можно прийти с другом\?/);
  expect(said(CLIENT)).toEqual([texts.ru.sent]); // confirmed once
  const relay = (await db.telegramRelay.findMany({ where: { chatId: String(CLIENT) } }))[0];

  calls = [];
  await msg(OWNER, "Да, конечно", { reply_to_message: { message_id: relay.messageId } });
  expect(to(CLIENT)).toEqual([{ method: "copyMessage", p: { chat_id: String(CLIENT), from_chat_id: String(OWNER), message_id: 7 } }]);
  expect(said(OWNER)).toEqual([ownerTexts.delivered]);

  calls = [];
  await msg(OWNER, "просто текст");
  await msg(OWNER, "ответ в пустоту", { reply_to_message: { message_id: 1 } });
  expect(said(OWNER)).toEqual([ownerTexts.howToReply, ownerTexts.unknown]);
  expect(to(CLIENT)).toEqual([]);

  // A client replying to a message of theirs can't reach other clients.
  calls = [];
  await msg(CLIENT, "x", { reply_to_message: { message_id: relay.messageId } });
  expect(to(CLIENT).some((c) => c.method === "copyMessage")).toBe(false);
});

it("copies voice and files, reports a client who blocked the bot", async () => {
  await link();
  await msg(CLIENT, undefined);
  expect(to(OWNER).map((c) => c.method)).toEqual(["sendMessage", "copyMessage"]);
  const relays = await db.telegramRelay.findMany({ where: { chatId: String(CLIENT) } });
  expect(relays).toHaveLength(2); // replying to either message works
  calls = [];
  refuse = (c) => (c.method === "copyMessage" ? [403, "Forbidden: bot was blocked by the user"] : undefined);
  await msg(OWNER, "ответ", { reply_to_message: { message_id: relays[1].messageId } });
  expect(said(OWNER).at(-1)).toBe(ownerTexts.blocked);
});

it("is honest when nobody can receive the question, and limits floods", async () => {
  await msg(CLIENT, "Есть кто?");
  expect(said(CLIENT)).toEqual([texts.ru.unavailable]);
  await link();
  for (let i = 0; i < 25; i++) await msg(CLIENT, `спам ${i}`);
  expect(to(OWNER).length).toBeLessThanOrEqual(15);
  expect(said(CLIENT).filter((s) => s === texts.ru.tooMany)).toHaveLength(1);
});

it("keeps quiet in groups", async () => {
  await handleUpdate({ message: { message_id: 1, chat: { id: -500, type: "group" }, text: "/start" } });
  expect(calls).toEqual([]);
});
