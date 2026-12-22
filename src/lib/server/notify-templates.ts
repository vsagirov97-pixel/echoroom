import "server-only";
import type { Locale } from "@/i18n/config";

/**
 * Notification texts. Client messages follow the language the request was sent in;
 * owner messages are in Russian (the admin interface language).
 * No invented facts: the studio address/phone are added only if set in the site settings.
 */
type BookingInfo = {
  site: string; // studio name from the settings
  ref: string;
  service: string;
  name: string;
  when?: string; // already formatted in the studio time zone
  note?: string | null;
};

const client = {
  ru: {
    createdSubject: (b: BookingInfo) => `Заявка ${b.ref} получена`,
    created: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nМы получили вашу заявку ${b.ref}: ${b.service}.` +
      (b.when ? `\nЖелаемое время: ${b.when} (время Риги).` : "") +
      `\n\nЭто ещё не подтверждение — мы проверим расписание и свяжемся с вами лично.\n\n${b.site}`,
    confirmedSubject: (b: BookingInfo) => `Заявка ${b.ref} подтверждена`,
    confirmed: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nВаша заявка ${b.ref} подтверждена: ${b.service}.` +
      (b.when ? `\nДата и время: ${b.when} (время Риги).` : "") +
      (b.note ? `\n\nКомментарий студии: ${b.note}` : "") +
      `\n\nДо встречи!\n${b.site}`,
    rejectedSubject: (b: BookingInfo) => `Заявка ${b.ref}`,
    rejected: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nК сожалению, мы не можем принять заявку ${b.ref} (${b.service}) в таком виде.` +
      (b.note ? `\n\nКомментарий студии: ${b.note}` : "") +
      `\n\nВы можете выбрать другое время или ответить на это письмо.\n${b.site}`,
    cancelledSubject: (b: BookingInfo) => `Заявка ${b.ref} отменена`,
    cancelled: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nЗаявка ${b.ref} (${b.service}) отменена.` + (b.note ? `\n\nКомментарий студии: ${b.note}` : "") + `\n\n${b.site}`,
    rescheduledSubject: (b: BookingInfo) => `Заявка ${b.ref}: новое время`,
    rescheduled: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nВремя по заявке ${b.ref} (${b.service}) изменено: ${b.when} (время Риги).` +
      (b.note ? `\n\nКомментарий студии: ${b.note}` : "") + `\n\n${b.site}`,
    reminderSubject: (b: BookingInfo) => `Напоминание: завтра ваша запись ${b.ref}`,
    reminder: (b: BookingInfo) =>
      `Здравствуйте, ${b.name}!\n\nНапоминаем о вашей записи ${b.ref}: ${b.service}.\nДата и время: ${b.when} (время Риги).` +
      `\n\nЕсли планы изменились, пожалуйста, сообщите нам заранее.\n\nДо встречи!\n${b.site}`,
  },
  lv: {
    createdSubject: (b: BookingInfo) => `Pieteikums ${b.ref} saņemts`,
    created: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nMēs saņēmām jūsu pieteikumu ${b.ref}: ${b.service}.` +
      (b.when ? `\nVēlamais laiks: ${b.when} (Rīgas laiks).` : "") +
      `\n\nTas vēl nav apstiprinājums — mēs pārbaudīsim grafiku un sazināsimies ar jums personīgi.\n\n${b.site}`,
    confirmedSubject: (b: BookingInfo) => `Pieteikums ${b.ref} apstiprināts`,
    confirmed: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nJūsu pieteikums ${b.ref} ir apstiprināts: ${b.service}.` +
      (b.when ? `\nDatums un laiks: ${b.when} (Rīgas laiks).` : "") +
      (b.note ? `\n\nStudijas komentārs: ${b.note}` : "") +
      `\n\nUz tikšanos!\n${b.site}`,
    rejectedSubject: (b: BookingInfo) => `Pieteikums ${b.ref}`,
    rejected: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nDiemžēl mēs nevaram pieņemt pieteikumu ${b.ref} (${b.service}) šādā veidā.` +
      (b.note ? `\n\nStudijas komentārs: ${b.note}` : "") +
      `\n\nVarat izvēlēties citu laiku vai atbildēt uz šo vēstuli.\n${b.site}`,
    cancelledSubject: (b: BookingInfo) => `Pieteikums ${b.ref} atcelts`,
    cancelled: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nPieteikums ${b.ref} (${b.service}) ir atcelts.` + (b.note ? `\n\nStudijas komentārs: ${b.note}` : "") + `\n\n${b.site}`,
    rescheduledSubject: (b: BookingInfo) => `Pieteikums ${b.ref}: jauns laiks`,
    rescheduled: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nPieteikuma ${b.ref} (${b.service}) laiks ir mainīts: ${b.when} (Rīgas laiks).` +
      (b.note ? `\n\nStudijas komentārs: ${b.note}` : "") + `\n\n${b.site}`,
    reminderSubject: (b: BookingInfo) => `Atgādinājums: rīt jūsu pieraksts ${b.ref}`,
    reminder: (b: BookingInfo) =>
      `Labdien, ${b.name}!\n\nAtgādinām par jūsu pierakstu ${b.ref}: ${b.service}.\nDatums un laiks: ${b.when} (Rīgas laiks).` +
      `\n\nJa plāni ir mainījušies, lūdzu, informējiet mūs savlaicīgi.\n\nUz tikšanos!\n${b.site}`,
  },
  en: {
    createdSubject: (b: BookingInfo) => `Request ${b.ref} received`,
    created: (b: BookingInfo) =>
      `Hello ${b.name},\n\nWe have received your request ${b.ref}: ${b.service}.` +
      (b.when ? `\nPreferred time: ${b.when} (Riga time).` : "") +
      `\n\nThis is not a confirmation yet — we will check the schedule and get back to you personally.\n\n${b.site}`,
    confirmedSubject: (b: BookingInfo) => `Request ${b.ref} confirmed`,
    confirmed: (b: BookingInfo) =>
      `Hello ${b.name},\n\nYour request ${b.ref} is confirmed: ${b.service}.` +
      (b.when ? `\nDate and time: ${b.when} (Riga time).` : "") +
      (b.note ? `\n\nNote from the studio: ${b.note}` : "") +
      `\n\nSee you soon!\n${b.site}`,
    rejectedSubject: (b: BookingInfo) => `Request ${b.ref}`,
    rejected: (b: BookingInfo) =>
      `Hello ${b.name},\n\nUnfortunately we can't accept request ${b.ref} (${b.service}) as it is.` +
      (b.note ? `\n\nNote from the studio: ${b.note}` : "") +
      `\n\nYou can pick another time or reply to this email.\n${b.site}`,
    cancelledSubject: (b: BookingInfo) => `Request ${b.ref} cancelled`,
    cancelled: (b: BookingInfo) =>
      `Hello ${b.name},\n\nRequest ${b.ref} (${b.service}) has been cancelled.` + (b.note ? `\n\nNote from the studio: ${b.note}` : "") + `\n\n${b.site}`,
    rescheduledSubject: (b: BookingInfo) => `Request ${b.ref}: new time`,
    rescheduled: (b: BookingInfo) =>
      `Hello ${b.name},\n\nThe time for request ${b.ref} (${b.service}) has changed: ${b.when} (Riga time).` +
      (b.note ? `\n\nNote from the studio: ${b.note}` : "") + `\n\n${b.site}`,
    reminderSubject: (b: BookingInfo) => `Reminder: your session ${b.ref} is tomorrow`,
    reminder: (b: BookingInfo) =>
      `Hello ${b.name},\n\nThis is a reminder of your session ${b.ref}: ${b.service}.\nDate and time: ${b.when} (Riga time).` +
      `\n\nIf your plans have changed, please let us know in advance.\n\nSee you soon!\n${b.site}`,
  },
} satisfies Record<Locale, Record<string, (b: BookingInfo) => string>>;

export type ClientEvent = "created" | "confirmed" | "rejected" | "cancelled" | "rescheduled" | "reminder";

export function clientMessage(locale: Locale, event: ClientEvent, b: BookingInfo) {
  const t = client[locale] ?? client.ru;
  return { subject: t[`${event}Subject`](b), body: t[event](b) };
}

export function ownerNewBooking(b: BookingInfo & { email: string; phone?: string | null; contact: string; adminUrl: string }) {
  const subject = `Новая заявка ${b.ref}: ${b.service}`;
  const body =
    `Новая заявка ${b.ref}\n` +
    `Услуга: ${b.service}\n` +
    (b.when ? `Время: ${b.when} (Рига)\n` : "") +
    `Имя: ${b.name}\nEmail: ${b.email}\n` +
    (b.phone ? `Телефон: ${b.phone}\n` : "") +
    `Связь: ${b.contact}\n\n` +
    `Заявка НЕ подтверждена автоматически. Открыть: ${b.adminUrl}`;
  // Telegram adds a button that opens the request, so the link itself is left out.
  const telegram = [
    `🆕 Новая заявка ${b.ref}`,
    "",
    `🎙 ${b.service}`,
    b.when ? `🕒 ${b.when} (Рига)` : null,
    "",
    `👤 ${b.name}`,
    b.phone ? `📞 ${b.phone}` : null,
    `✉️ ${b.email}`,
    `💬 Связь: ${b.contact}`,
    "",
    "Заявка ждёт вашего подтверждения.",
  ]
    .filter((x) => x != null)
    .join("\n");
  return { subject, body, telegram };
}

export function formatWhen(start: Date, end: Date, locale: Locale, tz: string) {
  const loc = locale === "en" ? "en-GB" : locale === "lv" ? "lv-LV" : "ru-RU";
  const date = new Intl.DateTimeFormat(loc, { dateStyle: "full", timeZone: tz }).format(start);
  const time = (d: Date) => new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(d);
  return `${date}, ${time(start)}–${time(end)}`;
}
