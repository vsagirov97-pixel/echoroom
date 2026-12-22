import type { Locale } from "@/i18n/config";

/**
 * What the bot says, in Telegram's HTML. Prices, questions and contacts come from the admin panel, never from here.
 */
export const chooseLanguage = "🌐 <b>Выберите язык</b>\nIzvēlieties valodu\nChoose a language";
export const languageNames: Record<Locale, string> = { ru: "Русский", lv: "Latviešu", en: "English" };

type Texts = Record<
  | "hello" | "prices" | "pricesText" | "allPrices" | "details" | "book" | "faq" | "contacts" | "ask" | "language" | "back" | "faqTitle" | "faqEmpty" | "contactsEmpty" | "bookText" | "askText"
  | "sent" | "tooMany" | "unavailable" | "phone" | "address" | "hours" | "menuCommand" | "description" | "about",
  string
>;

export const texts: Record<Locale, Texts> = {
  ru: {
    hello: "<b>Студия {site}</b>\n\nПокажу цены, помогу записаться и отвечу на вопросы. Можно просто написать сюда своими словами.",
    prices: "💶 Услуги и цены",
    book: "🎙 Записаться",
    faq: "💡 Частые вопросы",
    contacts: "📍 Контакты",
    ask: "💬 Задать вопрос",
    language: "🌐 Язык",
    back: "‹ В меню",
    faqTitle: "Нажмите номер вопроса:",
    faqEmpty: "Здесь пока нет ответов. Напишите свой вопрос, и мы ответим.",
    contactsEmpty: "Контакты пока не заполнены. Напишите прямо сюда, и мы ответим.",
    bookText: "<b>Запись в студию</b>\n\n1. Выберите на сайте услугу и удобное время.\n2. Мы проверим расписание.\n3. Подтвердим запись лично.",
    askText: "<b>Задайте вопрос</b>\n\nНапишите его прямо сюда. Можно голосовым или файлом.\n\n<i>Сообщение и ваше имя в Telegram увидит сотрудник студии. Ответ придёт в этот чат.</i>",
    sent: "✅ <b>Вопрос передан студии</b>\nОтвет придёт в этот чат.",
    tooMany: "Слишком много сообщений подряд. Подождите немного и напишите снова.",
    unavailable: "Сейчас не получилось передать вопрос. Оставьте, пожалуйста, заявку на сайте.",
    phone: "Телефон",
    address: "Адрес",
    hours: "Часы работы",
    menuCommand: "Главное меню",
    description: "Цены, запись и ответы на вопросы студии {site}. Нажмите «Старт».",
    pricesText: "Выберите раздел, чтобы увидеть, что входит и сколько стоит.",
    allPrices: "‹ Все услуги",
    details: "Подробнее на сайте",
    about: "Цены, запись и ответы на вопросы студии {site}",
  },
  lv: {
    hello: "<b>Studija {site}</b>\n\nParādīšu cenas, palīdzēšu pieteikties un atbildēšu uz jautājumiem. Varat vienkārši uzrakstīt šeit saviem vārdiem.",
    prices: "💶 Pakalpojumi un cenas",
    book: "🎙 Pieteikties",
    faq: "💡 Jautājumi",
    contacts: "📍 Kontakti",
    ask: "💬 Uzdot jautājumu",
    language: "🌐 Valoda",
    back: "‹ Uz izvēlni",
    faqTitle: "Nospiediet jautājuma numuru:",
    faqEmpty: "Šeit vēl nav atbilžu. Uzrakstiet savu jautājumu, un mēs atbildēsim.",
    contactsEmpty: "Kontakti vēl nav aizpildīti. Rakstiet tieši šeit, un mēs atbildēsim.",
    bookText: "<b>Pieteikšanās studijā</b>\n\n1. Izvēlieties vietnē pakalpojumu un ērtu laiku.\n2. Mēs pārbaudīsim grafiku.\n3. Apstiprināsim pieteikumu personīgi.",
    askText: "<b>Uzdodiet jautājumu</b>\n\nRakstiet tieši šeit. Varat sūtīt arī balss ziņu vai failu.\n\n<i>Ziņu un jūsu vārdu Telegram redzēs studijas darbinieks. Atbilde pienāks šajā čatā.</i>",
    sent: "✅ <b>Jautājums nodots studijai</b>\nAtbilde pienāks šajā čatā.",
    tooMany: "Pārāk daudz ziņu pēc kārtas. Lūdzu, nedaudz uzgaidiet un rakstiet vēlreiz.",
    unavailable: "Šobrīd neizdevās nodot jautājumu. Lūdzu, atstājiet pieteikumu vietnē.",
    phone: "Tālrunis",
    address: "Adrese",
    hours: "Darba laiks",
    menuCommand: "Galvenā izvēlne",
    description: "Studijas {site} cenas, pieteikšanās un atbildes uz jautājumiem. Nospiediet “Sākt”.",
    pricesText: "Izvēlieties sadaļu, lai redzētu, kas iekļauts un cik tas maksā.",
    allPrices: "‹ Visi pakalpojumi",
    details: "Vairāk vietnē",
    about: "Studijas {site} cenas, pieteikšanās un atbildes uz jautājumiem",
  },
  en: {
    hello: "<b>{site} studio</b>\n\nI can show prices, help you book and answer questions. Or just type what you need in your own words.",
    prices: "💶 Services and prices",
    book: "🎙 Book",
    faq: "💡 FAQ",
    contacts: "📍 Contacts",
    ask: "💬 Ask a question",
    language: "🌐 Language",
    back: "‹ Menu",
    faqTitle: "Tap the number of a question:",
    faqEmpty: "There are no answers here yet. Type your question and we will reply.",
    contactsEmpty: "Contacts haven't been added yet. Write to us right here and we will reply.",
    bookText: "<b>Book a session</b>\n\n1. Choose a service and a time on the website.\n2. We check the schedule.\n3. We confirm the booking personally.",
    askText: "<b>Ask a question</b>\n\nType it right here. A voice message or a file is fine too.\n\n<i>A member of the studio will see your message and your Telegram name. The answer will arrive in this chat.</i>",
    sent: "✅ <b>Your question has been passed to the studio</b>\nThe answer will arrive in this chat.",
    tooMany: "Too many messages in a row. Please wait a little and write again.",
    unavailable: "We couldn't pass on your question right now. Please send a request on the website.",
    phone: "Phone",
    address: "Address",
    hours: "Opening hours",
    menuCommand: "Main menu",
    description: "Prices, booking and answers from the {site} studio. Press Start.",
    pricesText: "Choose a section to see what's included and what it costs.",
    allPrices: "‹ All services",
    details: "More on the website",
    about: "Prices, booking and answers from the {site} studio",
  },
};

/** For the owner (the admin side of the project is in Russian). */
export const ownerTexts = {
  linked:
    "✅ <b>Готово, Telegram подключён к сайту</b>\n\nСюда придут новые заявки и вопросы клиентов.\nЧтобы ответить клиенту, нажмите «Ответить» на его сообщении и напишите текст.\n\n/menu покажет бота глазами клиента.",
  badCode: "Ссылка устарела. Нажмите кнопку в админке ещё раз (раздел «Интеграции»).",
  howToReply: "Чтобы ответить клиенту, нажмите «Ответить» на его сообщении. Просто сообщение сюда никому не отправляется.",
  unknown: "Не знаю, кому это передать: сообщение слишком старое или пришло не от клиента.",
  delivered: "✅ Ответ отправлен клиенту.",
  blocked: "⚠️ Не доставлено: клиент остановил бота. Попробуйте связаться с ним другим способом.",
  failed: "⚠️ Не доставлено: Telegram не принял сообщение. Попробуйте ещё раз.",
  openBooking: "Открыть заявку",
  /** `name` and `text` come already escaped. */
  question: (name: string, username: string | undefined, locale: Locale, text?: string) =>
    `💬 <b>${name}</b>${username ? ` @${username}` : ""} · ${locale.toUpperCase()}\n` +
    (text ? `<blockquote>${text}</blockquote>\n` : "\n") +
    "<i>Чтобы ответить, нажмите «Ответить» на этом сообщении.</i>",
};
