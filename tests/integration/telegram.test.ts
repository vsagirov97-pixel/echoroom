import { afterEach, expect, it, vi } from "vitest";
import { telegramChats } from "@/lib/server/notify";

afterEach(() => vi.unstubAllGlobals());

it("lists who wrote to the bot, newest first, each chat once", async () => {
  const from = (id: number, first_name: string) => ({ message: { chat: { id, first_name } } });
  vi.stubGlobal("fetch", async () =>
    Response.json({ ok: true, result: [from(1, "Анна"), from(2, "Борис"), { edited_message: {} }, from(1, "Анна"), { my_chat_member: { chat: { id: -5, title: "Студия" } } }] }),
  );
  expect(await telegramChats()).toEqual([{ id: "-5", name: "Студия" }, { id: "1", name: "Анна" }, { id: "2", name: "Борис" }]);
});

it("stays quiet when Telegram refuses or is unreachable", async () => {
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
  expect(await telegramChats()).toEqual([]);
  vi.stubGlobal("fetch", async () => Promise.reject(new Error("offline")));
  expect(await telegramChats()).toEqual([]);
});
