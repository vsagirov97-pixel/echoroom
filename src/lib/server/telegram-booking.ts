import "server-only";
import { priceLabel } from "@/components/ui/PriceTag";
import { categories } from "@/content/services";
import type { BookingMode, ServiceItem } from "@/content/types";
import { triState } from "@/domain/booking-schema";
import type { TelegramDraft } from "@/generated/prisma/client";
import { localizedPath, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { cachedSnapshot } from "./availability-snapshot";
import { createBooking, getPublicAvailability } from "./bookings";
import { getServices } from "./content";
import { db } from "./db";
import { processOutbox } from "./notify";
import { formatWhen } from "./notify-templates";
import { getSchedule } from "./schedule";
import { siteUrl } from "./site-url";
import { escapeHtml, telegram } from "./telegram-api";
import { bookingTexts, categoryIcons, statusTexts, texts } from "./telegram-texts";
import { clip, inRows, menuButton, send, show, siteBooking, type Button, type Screen } from "./telegram-ui";

/**
 * A booking request filled in inside the chat. It becomes the same kind of request as one from the website:
 * nothing is confirmed automatically. Answers are kept in a draft until the request is sent.
 */

type Data = {
  duration?: number;
  day?: string;
  start?: string;
  hasBackingTrack?: string;
  needsProcessing?: string;
  hasVocals?: string;
  trackCount?: number;
  task?: string;
  /** Empty: the client prefers an answer in this chat. */
  phone?: string;
};
type Step = keyof Data | "review";
type Draft = Omit<TelegramDraft, "data"> & { data: Data };

const stepsOf: Record<BookingMode, (keyof Data)[]> = {
  calendar: ["duration", "day", "start", "hasBackingTrack", "needsProcessing", "task", "phone"],
  order: ["hasVocals", "trackCount", "task", "phone"],
  project: ["task", "phone"],
};
const DAYS_PER_PAGE = 12;
const MAX_TASK = 2000;

const stepOf = (mode: BookingMode, d: Data): Step => stepsOf[mode].find((k) => d[k] === undefined) ?? "review";
const loc = (l: Locale) => (l === "en" ? "en-GB" : l);

/** Drafts left alone for a day are forgotten. */
async function loadDraft(chatId: string): Promise<Draft | null> {
  return (await db.telegramDraft.findFirst({ where: { chatId, updatedAt: { gt: new Date(Date.now() - 86_400_000) } } })) as Draft | null;
}
const saveData = (chatId: string, data: Data) => db.telegramDraft.updateMany({ where: { chatId }, data: { data } });

/** Forgets the unfinished request, so that further messages are questions again. */
export async function dropDraft(chatId: string, l: Locale) {
  const draft = await loadDraft(chatId);
  if (!draft) return;
  await db.telegramDraft.deleteMany({ where: { chatId } });
  const waitsForPhone = draft.data.task !== undefined && draft.data.phone === undefined;
  if (waitsForPhone) await removeKeyboard(chatId, bookingTexts[l].stopped);
}

const removeKeyboard = (chatId: string, text: string) => telegram("sendMessage", { chat_id: chatId, text, reply_markup: { remove_keyboard: true } });

// ——— Choosing a service ———

export async function chooseCategory(l: Locale): Promise<Screen> {
  const services = await getServices();
  const rows = categories.flatMap((c): Button[][] => {
    const items = services.filter((s) => s.categoryId === c.id);
    if (!items.length) return [];
    return [[{ text: `${categoryIcons[c.id]} ${c.title[l]}`, callback_data: items.length === 1 ? `bs:${items[0].id}` : `bc:${c.id}` }]];
  });
  const t = bookingTexts[l];
  return { text: t.intro, photo: "/images/bot-hello.jpg", buttons: [...rows, [{ text: t.onSite, url: siteBooking(l) }], menuButton(l)] };
}

export async function chooseService(categoryId: string, l: Locale): Promise<Screen | null> {
  const items = (await getServices()).filter((s) => s.categoryId === categoryId);
  const category = categories.find((c) => c.id === categoryId);
  if (!category || !items.length) return null;
  return {
    text: `${categoryIcons[category.id]} <b>${escapeHtml(category.title[l])}</b>\n\n${bookingTexts[l].service}`,
    buttons: [...items.slice(0, 25).map((s): Button[] => [{ text: s.title[l], callback_data: `bs:${s.id}` }]), [{ text: bookingTexts[l].back, callback_data: "book" }, ...menuButton(l)]],
  };
}

export async function startDraft(chatId: string, serviceId: string): Promise<boolean> {
  if (!(await getServices()).some((s) => s.id === serviceId)) return false;
  const fresh = { serviceId, data: {}, createdAt: new Date() };
  await db.telegramDraft.upsert({ where: { chatId }, update: fresh, create: { chatId, ...fresh } });
  return true;
}

// ——— Steps ———

export const dayLabel = (iso: string, l: Locale) => new Intl.DateTimeFormat(loc(l), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(/\.$/, "");
export const timeLabel = (iso: string, tz: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(iso));
const hoursLabel = (min: number, l: Locale, unit: string) => `${new Intl.NumberFormat(loc(l)).format(min / 60)} ${unit}`;

async function when(d: Data, l: Locale): Promise<string | undefined> {
  if (!d.start || !d.duration) return undefined;
  const start = new Date(d.start);
  return formatWhen(start, new Date(start.getTime() + d.duration * 60_000), l, (await getSchedule()).timezone);
}

/** What the current step asks, under everything already chosen. */
async function stepScreen(service: ServiceItem, d: Data, l: Locale, name: string, opts: { page?: number; notice?: string } = {}): Promise<Screen> {
  const t = bookingTexts[l];
  const dict = await getDictionary(l);
  const b = dict.booking;
  const step = stepOf(service.bookingMode, d);
  const steps = stepsOf[service.bookingMode];
  const done = step === "review" ? steps.length : steps.indexOf(step);
  const progress = "●".repeat(done + 1) + "○".repeat(steps.length - done);

  const at = await when(d, l);
  const chosen = [
    `${categoryIcons[service.categoryId]} <b>${escapeHtml(service.title[l])}</b>`,
    service.price.type !== "individual" && `💶 ${escapeHtml(priceLabel(service.price, dict, l))}`,
    at ? `🕒 ${escapeHtml(at)}` : d.day ? `📅 ${escapeHtml(dayLabel(d.day, l))} · ${hoursLabel(d.duration!, l, b.hours)}` : d.duration ? `🕒 ${hoursLabel(d.duration, l, b.hours)}` : false,
  ].filter(Boolean);
  const head = `${progress}\n\n${chosen.join("\n")}`;
  const nav: Button[] = [
    done ? { text: t.back, callback_data: "b:back" } : { text: t.back, callback_data: "book" },
    { text: t.cancel, callback_data: "menu" },
  ];
  const ask = (question: string, rows: Button[][], hint?: string): Screen => ({
    text: `${opts.notice ? `⚠️ ${opts.notice}\n\n` : ""}${head}\n\n<b>${escapeHtml(question)}</b>${hint ? `\n${hint}` : ""}`,
    buttons: [...rows, nav],
  });
  const option = (value: string | number, text: string): Button => ({ text, callback_data: `b:${step}:${value}` });

  switch (step) {
    case "duration": {
      const { allowedDurations } = await getSchedule();
      return ask(b.pickDuration, inRows(allowedDurations.map((m) => option(m, hoursLabel(m, l, b.hours))), 3));
    }
    case "day": {
      const days = (await getPublicAvailability(null, d.duration!, await cachedSnapshot()))?.days ?? [];
      if (!days.length) return ask(b.chooseDate, [[{ text: texts[l].ask, callback_data: "ask" }]], escapeHtml(b.noDays));
      const pages = Math.ceil(days.length / DAYS_PER_PAGE);
      const page = Math.min(Math.max(opts.page ?? 0, 0), pages - 1);
      const shown = days.slice(page * DAYS_PER_PAGE, (page + 1) * DAYS_PER_PAGE);
      const turn = [...(page > 0 ? [option(`p${page - 1}`, t.earlier)] : []), ...(page < pages - 1 ? [option(`p${page + 1}`, t.later)] : [])];
      return ask(b.chooseDate, [...inRows(shown.map((x) => option(x, dayLabel(x, l))), 3), ...(turn.length ? [turn] : [])], `<i>${t.freeOnly}</i>`);
    }
    case "start": {
      const a = await getPublicAvailability(d.day!, d.duration!, await cachedSnapshot());
      const slots = a?.slots ?? [];
      const rows = inRows(slots.slice(0, 80).map((s) => option(Date.parse(s) / 60_000, timeLabel(s, a!.timezone))), 4);
      return ask(b.chooseTime, rows, slots.length ? `<i>${escapeHtml(b.timezone)}</i>` : escapeHtml(b.noSlots));
    }
    case "hasBackingTrack":
    case "needsProcessing":
      return ask(b.fields[step], [[option("yes", b.yes), option("no", b.no)], [option("notSure", b.notSure)]]);
    case "hasVocals":
      return ask(b.fields.hasVocals, [[option("yes", b.yes), option("no", b.no)]]);
    case "trackCount":
      return ask(b.fields.trackCount, inRows(Array.from({ length: 10 }, (_, i) => option(i + 1, String(i + 1))), 5));
    case "task":
      return ask(b.fields.task, [], t.taskHint);
    case "phone":
      return ask(t.phone, [], t.phoneHint);
    case "review": {
      const answers = [
        d.hasBackingTrack && `${b.fields.hasBackingTrack} <b>${b[d.hasBackingTrack as "yes"]}</b>`,
        d.needsProcessing && `${b.fields.needsProcessing} <b>${b[d.needsProcessing as "yes"]}</b>`,
        d.hasVocals && `${b.fields.hasVocals} <b>${b[d.hasVocals as "yes"]}</b>`,
        d.trackCount && `${b.fields.trackCount} <b>${d.trackCount}</b>`,
      ].filter(Boolean);
      return {
        text: [
          `${opts.notice ? `⚠️ ${opts.notice}\n\n` : ""}<b>${b.reviewTitle}</b>`,
          chosen.join("\n"),
          answers.join("\n"),
          `<blockquote>${clip(d.task!, 900)}</blockquote>`,
          `👤 ${escapeHtml(name)}\n${d.phone ? `📞 ${escapeHtml(d.phone)}` : t.answerHere}`,
          `<i>${t.consent.replace("{link}", `${siteUrl()}${localizedPath(l, "privacy")}`)}</i>`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        buttons: [[{ text: t.agreeSend, callback_data: "b:send", style: "success" }], nav],
      };
    }
  }
}

/** Shows the current step: in place of the pressed message, or as a new one after the client has typed something. */
export async function showStep(chatId: string, l: Locale, name: string, editId?: number, opts: { page?: number; notice?: string } = {}) {
  const draft = await loadDraft(chatId);
  const service = draft && (await getServices()).find((s) => s.id === draft.serviceId);
  if (!draft || !service) return void (await show(chatId, await chooseCategory(l), editId));
  const s = await stepScreen(service, draft.data, l, name, opts);
  if (stepOf(service.bookingMode, draft.data) !== "phone") return void (await show(chatId, s, editId));
  // Only a keyboard under the text field can offer to share one's own number.
  const t = bookingTexts[l];
  await telegram("sendMessage", {
    chat_id: chatId,
    text: s.text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: { keyboard: [[{ text: t.sharePhone, request_contact: true }], [{ text: t.noPhone }], [{ text: t.back }, { text: t.cancel }]], resize_keyboard: true, one_time_keyboard: true },
  });
}

/** A pressed option, "step:value". Old messages stay on screen, so every value is checked anew. */
export async function pressOption(chatId: string, l: Locale, name: string, value: string, editId?: number) {
  const draft = await loadDraft(chatId);
  const service = draft && (await getServices()).find((s) => s.id === draft.serviceId);
  if (!draft || !service) return showStep(chatId, l, name, editId);
  const d = { ...draft.data };
  const steps = stepsOf[service.bookingMode];
  const now = stepOf(service.bookingMode, d);

  if (value === "send") return now === "review" ? sendRequest(draft, service, l, name, editId) : showStep(chatId, l, name, editId);
  if (value === "back") {
    const last = steps[(now === "review" ? steps.length : steps.indexOf(now)) - 1];
    if (last) delete d[last];
    await saveData(chatId, d);
    return showStep(chatId, l, name, editId);
  }

  const i = value.indexOf(":");
  const step = value.slice(0, i) as keyof Data;
  const v = value.slice(i + 1);
  // An answer to a step not reached yet (or not of this service) is ignored.
  if (!steps.includes(step) || (now !== "review" && steps.indexOf(step) > steps.indexOf(now))) return showStep(chatId, l, name, editId);
  if (step === "day" && /^p\d{1,2}$/.test(v)) {
    if (now === "day") return showStep(chatId, l, name, editId, { page: Number(v.slice(1)) });
    return showStep(chatId, l, name, editId);
  }
  if (step === "duration" && (await getSchedule()).allowedDurations.includes(Number(v))) {
    d.duration = Number(v);
    delete d.day;
    delete d.start;
  } else if (step === "day" && (await getPublicAvailability(null, d.duration!, await cachedSnapshot()))?.days.includes(v)) {
    d.day = v;
    delete d.start;
  } else if (step === "start" && /^\d{1,10}$/.test(v)) {
    const iso = new Date(Number(v) * 60_000).toISOString();
    if ((await getPublicAvailability(d.day!, d.duration!, await cachedSnapshot()))?.slots.includes(iso)) d.start = iso;
  } else if ((step === "hasBackingTrack" || step === "needsProcessing") && triState.safeParse(v).success) d[step] = v;
  else if (step === "hasVocals" && (v === "yes" || v === "no")) d.hasVocals = v;
  else if (step === "trackCount" && /^\d{1,2}$/.test(v) && Number(v) >= 1) d.trackCount = Number(v);
  await saveData(chatId, d);
  return showStep(chatId, l, name, editId);
}

/** Labels of the phone keyboard: it may stay on screen after the request is gone. */
const keyboardLabels = new Set(locales.flatMap((l) => [bookingTexts[l].sharePhone, bookingTexts[l].noPhone, bookingTexts[l].back, bookingTexts[l].cancel]));
export const isKeyboardLabel = (text?: string) => Boolean(text && keyboardLabels.has(text));

/** A typed answer (the task or the phone number). False: the message is not part of a request. */
export async function typedAnswer(chatId: string, l: Locale, name: string, m: { text?: string; contact?: { phone_number: string } }): Promise<boolean> {
  const draft = await loadDraft(chatId);
  const service = draft && (await getServices()).find((s) => s.id === draft.serviceId);
  if (!draft || !service) return false;
  const t = bookingTexts[l];
  const step = stepOf(service.bookingMode, draft.data);
  const text = m.text?.trim();

  if (step === "task") {
    if (!text) await send(chatId, t.textOnly);
    else if (text.length > MAX_TASK) await send(chatId, t.tooLong);
    else {
      await saveData(chatId, { ...draft.data, task: text });
      await showStep(chatId, l, name);
    }
    return true;
  }
  if (step !== "phone") return false;

  if (text === t.cancel) {
    await dropDraft(chatId, l);
    return true;
  }
  if (text === t.back) {
    await removeKeyboard(chatId, t.back);
    await pressOption(chatId, l, name, "back");
    return true;
  }
  const phone = m.contact ? `+${m.contact.phone_number.replace(/\D/g, "")}` : text === t.noPhone ? "" : text;
  if (phone === undefined || (phone && !/^\+?[0-9 ()-]{6,20}$/.test(phone))) {
    await send(chatId, (await getDictionary(l)).booking.errPhone);
    return true;
  }
  await saveData(chatId, { ...draft.data, phone });
  await removeKeyboard(chatId, phone ? t.phoneSaved : t.answerHere);
  await showStep(chatId, l, name);
  return true;
}

// ——— Sending ———

async function sendRequest(draft: Draft, service: ServiceItem, l: Locale, name: string, editId?: number) {
  // Claimed first: a double tap sends one request.
  const { count } = await db.telegramDraft.deleteMany({ where: { chatId: draft.chatId } });
  if (!count) return;
  const { chatId, data: d } = draft;
  const t = bookingTexts[l];
  const b = (await getDictionary(l)).booking;
  const answers =
    service.bookingMode === "calendar"
      ? { task: d.task, hasBackingTrack: d.hasBackingTrack, needsProcessing: d.needsProcessing }
      : service.bookingMode === "order"
        ? { task: d.task, hasVocals: d.hasVocals, trackCount: d.trackCount }
        : { task: d.task };
  const restore = (data: Data) => db.telegramDraft.create({ data: { chatId, serviceId: draft.serviceId, data, createdAt: draft.createdAt } });

  let result: Awaited<ReturnType<typeof createBooking>>;
  try {
    result = await createBooking(
      {
        serviceId: service.id,
        locale: l,
        answers,
        slot: d.start ? { start: d.start, durationMinutes: d.duration } : undefined,
        contact: { name, phone: d.phone, preferredContact: d.phone ? "phone" : "telegram", consent: true },
        startedAt: draft.createdAt.getTime(),
      },
      `telegram:${chatId}`,
      new Date(),
      { chatId },
    );
  } catch (e) {
    await restore(d);
    await showStep(chatId, l, name, editId, { notice: b.errorGeneric });
    throw e;
  }
  if (!result.ok) {
    const taken = result.error === "slot_taken" || result.error === "slot_unavailable";
    await restore(taken ? { ...d, start: undefined } : d);
    return showStep(chatId, l, name, editId, { notice: taken ? b.errorSlotTaken : result.error === "rate_limited" ? b.errorRateLimited : b.errorGeneric });
  }
  const at = await when(d, l);
  await show(
    chatId,
    {
      text: `✅ <b>${b.successTitle}</b>\n\n${categoryIcons[service.categoryId]} ${escapeHtml(service.title[l])}${at ? `\n🕒 ${escapeHtml(at)}` : ""}\n\n${t.sentText.replace("{ref}", `<b>${result.ref}</b>`)}`,
      buttons: [[{ text: t.mine, callback_data: "my" }], menuButton(l)],
    },
    editId,
  );
  await processOutbox(5).catch((e) => console.error("[outbox]", e)); // the owner hears about it at once
}

// ——— The client's own requests ———

export const hasRequests = async (chatId: string) => (await db.booking.count({ where: { telegramChatId: chatId }, take: 1 })) > 0;

export async function myRequests(chatId: string, l: Locale): Promise<Screen> {
  const t = bookingTexts[l];
  const [rows, services, { timezone }] = await Promise.all([
    db.booking.findMany({ where: { telegramChatId: chatId }, orderBy: { createdAt: "desc" }, take: 5 }),
    getServices(),
    getSchedule(),
  ]);
  const list = rows.map((r) => {
    const service = services.find((s) => s.id === r.serviceId);
    const at = r.startsAt && r.endsAt ? `\n🕒 ${escapeHtml(formatWhen(r.startsAt, r.endsAt, l, timezone))}` : "";
    return `<b>${escapeHtml(service?.title[l] ?? r.serviceTitle)}</b>${at}\n${statusTexts[l][r.status]} · ${r.publicRef}`;
  });
  return {
    text: `<b>${t.mine}</b>\n\n${list.length ? `${list.join("\n\n")}\n\n<i>${t.change}</i>` : t.mineEmpty}`,
    buttons: [[{ text: texts[l].book, callback_data: "book", style: "primary" }], menuButton(l)],
  };
}
