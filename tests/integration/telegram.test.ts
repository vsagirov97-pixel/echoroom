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
const press = (id: number, data: string) => handleUpdate({ callback_query: { id: "q", data, from: { first_name: "Анна", language_code: "ru" }, message: { message_id: 9, chat: { id, type: "private" } } } });

async function clean() {
  await db.telegramBot.deleteMany();
  await db.telegramDraft.deleteMany({ where: { chatId: { startsWith: "8800" } } });
  const ids = (await db.booking.findMany({ where: { telegramChatId: { startsWith: "8800" } }, select: { id: true } })).map((b) => b.id);
  await db.outboxMessage.deleteMany({ where: { OR: [{ bookingId: { in: ids } }, { recipient: { startsWith: "8800" } }] } });
  await db.auditLog.deleteMany({ where: { entityId: { in: ids } } });
  await db.booking.deleteMany({ where: { id: { in: ids } } });
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "booking:ip:" } } });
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
    for (const a of ["prices", ...cats.map((c) => `cat:${c}`), ...cats.map((c) => `bc:${c}`), "my", "book", "faq", "contacts", "ask", "lang", ...faq.map((f) => `faq:${f.id}`)]) {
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

// ——— Booking in the chat ———

const buttonsOf = (c: Call) => ((c.p.reply_markup as { inline_keyboard?: { text: string; callback_data?: string }[][] })?.inline_keyboard ?? []).flat();
const last = (id: number) => to(id).at(-1)!;
/** Presses the first button of the newest message whose data starts with `prefix`, as a person would. */
const tap = async (id: number, prefix: string) => {
  const b = buttonsOf(last(id)).find((x) => x.callback_data?.startsWith(prefix));
  if (!b) throw new Error(`no button ${prefix} under: ${last(id).p.text}`);
  await press(id, b.callback_data!);
  return b.callback_data!;
};
const toReview = async () => {
  await press(CLIENT, "bs:vocal-solo");
  for (const p of ["b:duration:", "b:day:2", "b:start:", "b:hasBackingTrack:yes", "b:needsProcessing:notSure"]) await tap(CLIENT, p);
  await msg(CLIENT, "Записать песню <b>на 3 минуты</b> & бэки");
  expect(JSON.stringify(last(CLIENT).p.reply_markup)).toContain("request_contact");
};
const theBooking = () => db.booking.findFirstOrThrow({ where: { telegramChatId: String(CLIENT) } });

it("books a session in the chat; the owner confirms with a button and the client is told", async () => {
  await link();
  await toReview();
  await msg(CLIENT, undefined, { contact: { phone_number: "37120000000" } });
  const review = last(CLIENT);
  expectValidHtml(String(review.p.text));
  expect(review.p.text).toContain("+37120000000");
  expect(review.p.text).toContain("на 3 минуты");
  expect(await db.booking.count({ where: { telegramChatId: String(CLIENT) } })).toBe(0); // nothing without consent
  await Promise.all([press(CLIENT, "b:send"), press(CLIENT, "b:send")]);
  const b = await theBooking(); // exactly one, or the next line fails
  expect(await db.booking.count({ where: { telegramChatId: String(CLIENT) } })).toBe(1);
  expect(b).toMatchObject({ status: "NEW", email: null, phone: "+37120000000", preferredContact: "PHONE", type: "SESSION", holdsSlot: true, name: "Анна" });
  expect(b.answers).toMatchObject({ hasBackingTrack: "yes", needsProcessing: "notSure", task: "Записать песню <b>на 3 минуты</b> & бэки" });
  expect(said(CLIENT).some((s) => s.includes(b.publicRef))).toBe(true);

  // A stranger pressing the owner's buttons changes nothing.
  await press(CLIENT, `o:yes:${b.id}`);
  expect((await theBooking()).status).toBe("NEW");

  const notice = to(OWNER).find((c) => String(c.p.text).includes(b.publicRef))!;
  const confirm = buttonsOf(notice).find((x) => x.callback_data?.startsWith("o:ok:"))!.callback_data!;
  await press(OWNER, confirm);
  expect((await theBooking()).status).toBe("NEW"); // asks first
  expectValidHtml(String(last(OWNER).p.text));
  await tap(OWNER, "o:yes:");
  expect((await theBooking()).status).toBe("CONFIRMED");
  expect(said(CLIENT).at(-1)).toContain(`${b.publicRef} подтверждена`);
  expect(buttonsOf(last(CLIENT))[0].callback_data).toBe("my");
  const told = to(CLIENT).length;
  await press(OWNER, `o:yes:${b.id}`); // an old button
  expect(to(CLIENT)).toHaveLength(told);

  // Replying to the request writes to the client.
  const relay = await db.telegramRelay.findFirstOrThrow({ where: { chatId: String(CLIENT) } });
  await msg(OWNER, "Возьмите минус на флешке", { reply_to_message: { message_id: relay.messageId } });
  expect(last(CLIENT).method).toBe("copyMessage");

  await press(CLIENT, "my");
  expect(said(CLIENT).at(-1)).toContain("✅ Подтверждена");
  await press(OWNER, "o:list");
  expect(buttonsOf(last(OWNER)).some((x) => x.callback_data?.startsWith("o:card:"))).toBe(true);
});

const booked = async () => {
  await link();
  await toReview();
  await msg(CLIENT, "Без телефона, ответьте здесь");
  await tap(CLIENT, "b:send");
  return theBooking();
};

it("the owner opens a confirmed session from the list, moves it and then cancels it", async () => {
  const b = await booked();
  await press(OWNER, `o:yes:${b.id}`);
  let found = false;
  for (let page = 0; page < 30 && !found; page++) {
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "tg:" } } });
    await press(OWNER, `o:list:${page}`);
    found = buttonsOf(last(OWNER)).some((x) => x.callback_data === `o:card:${b.id}`);
  }
  expect(found).toBe(true);

  // A stranger can't move or cancel anything.
  await press(CLIENT, `o:off:${b.id}`);
  await press(CLIENT, `o:move:${b.id}:${(b.startsAt!.getTime() + 86_400_000 * 7) / 60_000}`);
  expect(await theBooking()).toMatchObject({ status: "CONFIRMED", startsAt: b.startsAt });

  await press(OWNER, `o:card:${b.id}`);
  await tap(OWNER, "o:day:");
  const own = new Date(b.startsAt!).toISOString().slice(0, 10);
  const day = buttonsOf(last(OWNER)).find((x) => x.callback_data?.startsWith("o:time:") && !x.callback_data.endsWith(own))!;
  await press(OWNER, day.callback_data!);
  const at = await tap(OWNER, "o:at:");
  expect((await theBooking()).startsAt).toEqual(b.startsAt); // asks first
  for (const c of to(OWNER)) {
    expectValidHtml(String(c.p.text));
    for (const x of buttonsOf(c)) expect(Buffer.byteLength(x.callback_data ?? "")).toBeLessThanOrEqual(64);
  }
  const told = to(CLIENT).length;
  await Promise.all([press(OWNER, at.replace("o:at:", "o:move:")), press(OWNER, at.replace("o:at:", "o:move:"))]);
  const moved = await theBooking();
  expect(moved).toMatchObject({ status: "CONFIRMED", holdsSlot: true });
  expect(moved.startsAt!.getTime() / 60_000).toBe(Number(at.split(":")[3]));
  expect(moved.endsAt!.getTime() - moved.startsAt!.getTime()).toBe(b.endsAt!.getTime() - b.startsAt!.getTime());
  expect(to(CLIENT)).toHaveLength(told + 1); // told once
  expect(said(CLIENT).at(-1)).toContain("Новое время");

  await press(OWNER, `o:card:${b.id}`);
  await tap(OWNER, "o:cancel:");
  expect((await theBooking()).status).toBe("CONFIRMED"); // asks first
  await tap(OWNER, "o:off:");
  expect(await theBooking()).toMatchObject({ status: "CANCELLED", holdsSlot: false });
  expect(said(CLIENT).at(-1)).toContain("отменена");
  await press(OWNER, at.replace("o:at:", "o:move:")); // an old button
  expect((await theBooking()).status).toBe("CANCELLED");
});

it("confirms a new request for another time, and offers others when that one is blocked", async () => {
  const b = await booked();
  await press(OWNER, `o:day:${b.id}`);
  await tap(OWNER, "o:time:");
  const start = Number((await tap(OWNER, "o:at:")).split(":")[3]);
  const block = await db.blockedPeriod.create({ data: { startsAt: new Date(start * 60_000), endsAt: new Date((start + 30) * 60_000), reason: "test" } });
  try {
    await press(OWNER, `o:move:${b.id}:${start}`);
    expect((await theBooking()).status).toBe("NEW");
    expect(said(OWNER).at(-1)).toContain("⚠️");
  } finally {
    await db.blockedPeriod.delete({ where: { id: block.id } });
  }
  await press(OWNER, `o:move:${b.id}:${start}`);
  expect((await theBooking()).status).toBe("CONFIRMED");
  expect(said(CLIENT).at(-1)).toContain("подтверждена на это время");
});

it("rejects a request on the owner's second tap only", async () => {
  await link();
  await press(CLIENT, "bs:lyrics");
  await msg(CLIENT, "Текст для песни");
  await msg(CLIENT, "abc"); // not a phone number
  expect(said(CLIENT).at(-1)).toContain("+371");
  await msg(CLIENT, "Без телефона, ответьте здесь");
  await tap(CLIENT, "b:send");
  const b = await theBooking();
  expect(b).toMatchObject({ phone: null, preferredContact: "TELEGRAM", startsAt: null });
  await press(OWNER, `o:no:${b.id}`);
  await tap(OWNER, "o:nope:");
  expect((await theBooking()).status).toBe("REJECTED");
  expect(said(CLIENT).at(-1)).toContain("Не получилось принять");
});

it("asks for another time when the chosen one has just been taken, keeping the answers", async () => {
  await toReview();
  const draft = await db.telegramDraft.findUniqueOrThrow({ where: { chatId: String(CLIENT) } });
  const { start } = draft.data as { start: string };
  const other = await db.blockedPeriod.create({ data: { startsAt: new Date(start), endsAt: new Date(Date.parse(start) + 3_600_000), reason: "test" } });
  try {
    await msg(CLIENT, "Без телефона, ответьте здесь");
    await tap(CLIENT, "b:send");
    expect(await db.booking.count({ where: { telegramChatId: String(CLIENT) } })).toBe(0);
    expect(said(CLIENT).at(-1)).toContain("⚠️");
    const kept = (await db.telegramDraft.findUniqueOrThrow({ where: { chatId: String(CLIENT) } })).data as Record<string, unknown>;
    expect(kept.start).toBeUndefined();
    expect(kept.task).toBeTruthy();
  } finally {
    await db.blockedPeriod.delete({ where: { id: other.id } });
  }
});

it("ignores forged and outdated options, goes back, and forgets the request when the client leaves", async () => {
  await link();
  await press(CLIENT, "b:send"); // no request at all
  await press(CLIENT, "bs:vocal-solo");
  for (const x of ["b:start:1", "b:task:x", "b:duration:7", "b:nonsense", "b:day:2020-01-01", "b:send"]) await press(CLIENT, x);
  const data = async () => (await db.telegramDraft.findUnique({ where: { chatId: String(CLIENT) } }))?.data;
  expect(await data()).toEqual({});
  await press(CLIENT, "b:duration:60");
  await press(CLIENT, "b:day:2020-01-01");
  await press(CLIENT, "b:day:p1");
  expect(await data()).toEqual({ duration: 60 });
  await press(CLIENT, "b:back");
  expect(await data()).toEqual({});

  // A question in the middle of choosing still reaches the studio.
  await msg(CLIENT, "А парковка есть?");
  expect(said(OWNER).at(-1)).toContain("А парковка есть?");
  await press(CLIENT, "menu");
  expect(await data()).toBeUndefined();
  expect(await db.booking.count({ where: { telegramChatId: String(CLIENT) } })).toBe(0);
});

it("shows every booking step in every language", async () => {
  const services = await getServices();
  for (const l of locales) {
    for (const mode of ["calendar", "order", "project"]) {
      await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: "tg:" } } });
      calls = [];
      await press(CLIENT, `lang:${l}`);
      await press(CLIENT, `bs:${services.find((s) => s.bookingMode === mode)!.id}`);
      for (const p of mode === "calendar" ? ["b:duration:", "b:day:2", "b:start:", "b:hasBackingTrack:", "b:needsProcessing:"] : mode === "order" ? ["b:hasVocals:", "b:trackCount:"] : []) await tap(CLIENT, p);
      await msg(CLIENT, "x");
      await msg(CLIENT, "+371 20000000");
      expect(buttonsOf(last(CLIENT)).map((b) => b.callback_data)).toContain("b:send");
      for (const c of to(CLIENT)) {
        expectValidHtml(String(c.p.text));
        expect(String(c.p.text)).not.toMatch(/\bundefined\b|\bnull\b|\{/);
        for (const b of buttonsOf(c)) expect(Buffer.byteLength(b.callback_data ?? "")).toBeLessThanOrEqual(64);
      }
    }
  }
});

it("a new owner's chat never receives messages meant for clients", async () => {
  await db.outboxMessage.create({ data: { channel: "TELEGRAM", kind: "booking.confirmed.client", recipient: String(CLIENT), body: "x", nextAttemptAt: new Date(Date.now() + 3_600_000) } });
  await link();
  expect(await db.outboxMessage.count({ where: { recipient: String(CLIENT) } })).toBe(1);
});

it("brings the bot's page in Telegram up to date once after an update", async () => {
  await link();
  await db.telegramBot.updateMany({ data: { look: 0 } });
  await msg(CLIENT, "/menu");
  await msg(CLIENT, "/menu");
  expect(calls.filter((c) => c.method === "setMyProfilePhoto")).toHaveLength(1);
});

it("keeps quiet in groups", async () => {
  await handleUpdate({ message: { message_id: 1, chat: { id: -500, type: "group" }, text: "/start" } });
  expect(calls).toEqual([]);
});
