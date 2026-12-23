import type { CategoryId } from "@/content/types";
import type { BookingStatus } from "@/generated/prisma/enums";
import type { Locale } from "@/i18n/config";

/**
 * What the bot says, in Telegram's HTML. Prices, questions and contacts come from the admin panel, never from here.
 */
export const chooseLanguage = "🌐 <b>Выберите язык</b>\nIzvēlieties valodu\nChoose a language";
export const languageNames: Record<Locale, string> = { ru: "Русский", lv: "Latviešu", en: "English" };

type Texts = Record<
  | "hello" | "prices" | "pricesText" | "allPrices" | "details" | "book" | "faq" | "contacts" | "ask" | "language" | "back" | "faqTitle" | "faqEmpty" | "contactsEmpty" | "bookCommand" | "myCommand" | "askText"
  | "sent" | "tooMany" | "unavailable" | "menuCommand" | "description" | "about",
  string
>;

export const texts: Record<Locale, Texts> = {
  ru: {
    hello: "<b>Студия {site}</b>\n\nВыберите услугу и свободное время, отправьте заявку, и подтверждение придёт прямо сюда. А если есть вопрос, просто напишите его.",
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
    bookCommand: "Записаться",
    myCommand: "Мои заявки",
    askText: "<b>Задайте вопрос</b>\n\nНапишите его прямо сюда. Можно голосовым или файлом.\n\n<i>Сообщение и ваше имя в Telegram увидит сотрудник студии. Ответ придёт в этот чат.</i>",
    sent: "✅ <b>Вопрос передан студии</b>\nОтвет придёт в этот чат.",
    tooMany: "Слишком много сообщений подряд. Подождите немного и напишите снова.",
    unavailable: "Сейчас не получилось передать вопрос. Оставьте, пожалуйста, заявку на сайте.",
    menuCommand: "Главное меню",
    description: "Цены, запись и ответы на вопросы студии {site}. Нажмите «Старт».",
    pricesText: "Выберите раздел, чтобы увидеть, что входит и сколько стоит.",
    allPrices: "‹ Все услуги",
    details: "Подробнее на сайте",
    about: "Цены, запись и ответы на вопросы студии {site}",
  },
  lv: {
    hello: "<b>Studija {site}</b>\n\nIzvēlieties pakalpojumu un brīvu laiku, nosūtiet pieteikumu, un apstiprinājumu saņemsiet šeit pat. Ja ir kāds jautājums, vienkārši uzrakstiet to.",
    prices: "💶 Pakalpojumi un cenas",
    book: "🎙 Pieteikties",
    faq: "💡 Jautājumi",
    contacts: "📍 Kontakti",
    ask: "💬 Uzdot jautājumu",
    language: "🌐 Valoda",
    back: "‹ Uz izvēlni",
    faqTitle: "Nospiediet jautājuma numuru:",
    faqEmpty: "Šeit vēl nav atbilžu. Uzrakstiet savu jautājumu, un mēs atbildēsim.",
    contactsEmpty: "Kontaktinformācija vēl nav pievienota. Rakstiet tieši šeit, un mēs atbildēsim.",
    bookCommand: "Pieteikties",
    myCommand: "Mani pieteikumi",
    askText: "<b>Uzdodiet jautājumu</b>\n\nRakstiet tieši šeit. Varat sūtīt arī balss ziņu vai failu.\n\n<i>Ziņu un jūsu vārdu Telegram redzēs studijas darbinieks. Atbildi saņemsiet šajā čatā.</i>",
    sent: "✅ <b>Jautājums nodots studijai</b>\nAtbildi saņemsiet šajā čatā.",
    tooMany: "Pārāk daudz ziņu pēc kārtas. Lūdzu, nedaudz uzgaidiet un rakstiet vēlreiz.",
    unavailable: "Pašlaik neizdevās nosūtīt jautājumu. Lūdzu, nosūtiet pieteikumu vietnē.",
    menuCommand: "Galvenā izvēlne",
    description: "Studijas {site} cenas, pieteikšanās un atbildes uz jautājumiem. Nospiediet „Sākt”.",
    pricesText: "Izvēlieties sadaļu, lai redzētu, kas iekļauts un cik tas maksā.",
    allPrices: "‹ Visi pakalpojumi",
    details: "Vairāk vietnē",
    about: "Studijas {site} cenas, pieteikšanās un atbildes uz jautājumiem",
  },
  en: {
    hello: "<b>{site} studio</b>\n\nPick a service and a free time, send a request, and the confirmation will arrive right here. Got a question? Just type it.",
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
    bookCommand: "Book a session",
    myCommand: "My requests",
    askText: "<b>Ask a question</b>\n\nType it right here. A voice message or a file is fine too.\n\n<i>A member of the studio will see your message and your Telegram name. The answer will arrive in this chat.</i>",
    sent: "✅ <b>Your question has been passed to the studio</b>\nThe answer will arrive in this chat.",
    tooMany: "Too many messages in a row. Please wait a little and write again.",
    unavailable: "We couldn't pass on your question right now. Please send a request on the website.",
    menuCommand: "Main menu",
    description: "Prices, booking and answers from the {site} studio. Press Start.",
    pricesText: "Choose a section to see what's included and what it costs.",
    allPrices: "‹ All services",
    details: "More on the website",
    about: "Prices, booking and answers from the {site} studio",
  },
};

export const categoryIcons: Record<CategoryId, string> = { vocal: "🎙", mixing: "🎚", repertoire: "🎵", composition: "🎼", arrangement: "🎹", lyrics: "✍️", fullProduction: "💿" };

type BookingTexts = Record<
  | "intro" | "service" | "onSite" | "back" | "cancel" | "earlier" | "later" | "freeOnly" | "taskHint" | "textOnly" | "tooLong" | "phone" | "phoneHint" | "sharePhone" | "noPhone" | "phoneSaved" | "answerHere"
  | "consent" | "agreeSend" | "sentText" | "stopped" | "mine" | "mineEmpty" | "change",
  string
>;

/** Booking inside the chat. The questions themselves come from the website's form. */
export const bookingTexts: Record<Locale, BookingTexts> = {
  ru: {
    intro: "<b>Запись в студию</b>\n\nЧто будем делать? Дальше несколько коротких вопросов.",
    service: "Выберите услугу:",
    onSite: "Записаться на сайте",
    back: "‹ Назад",
    cancel: "✕ Отменить",
    earlier: "‹ Раньше",
    later: "Позже ›",
    freeOnly: "Показаны только свободные дни.",
    taskHint: "Напишите в ответ одним сообщением. Хватит пары предложений.",
    textOnly: "Опишите, пожалуйста, задачу текстом. Файлы и голосовые можно будет прислать сюда после заявки.",
    tooLong: "Слишком длинно для заявки. Уложитесь, пожалуйста, в 2000 знаков, детали можно прислать позже.",
    phone: "Ваш телефон?",
    phoneHint: "Нажмите кнопку внизу или напишите номер. Можно и без телефона, тогда ответим здесь.",
    sharePhone: "📱 Отправить мой номер",
    noPhone: "Без телефона, ответьте здесь",
    phoneSaved: "📞 Номер записан",
    answerHere: "💬 Ответим в этом чате",
    consent: 'Нажимая кнопку, вы соглашаетесь на обработку данных для ответа на заявку по <a href="{link}">политике конфиденциальности</a>.',
    agreeSend: "✅ Согласен, отправить",
    sentText: "Номер заявки: {ref}. Это ещё не подтверждение: мы проверим расписание, и ответ придёт в этот чат.",
    stopped: "Заявка отменена, ничего не отправлено.",
    mine: "🗂 Мои заявки",
    mineEmpty: "Заявок из этого чата пока нет.",
    change: "Нужно перенести или отменить? Просто напишите сюда.",
  },
  lv: {
    intro: "<b>Pieteikšanās studijā</b>\n\nKas jūs interesē? Pēc tam uzdosim dažus īsus jautājumus.",
    service: "Izvēlieties pakalpojumu:",
    onSite: "Pieteikties vietnē",
    back: "‹ Atpakaļ",
    cancel: "✕ Atcelt",
    earlier: "‹ Agrāk",
    later: "Vēlāk ›",
    freeOnly: "Redzamas tikai brīvās dienas.",
    taskHint: "Atbildiet ar vienu ziņu. Pietiks ar pāris teikumiem.",
    textOnly: "Lūdzu, aprakstiet savu ieceri rakstiski. Failus un balss ziņas varēsiet atsūtīt šeit pēc pieteikuma.",
    tooLong: "Pieteikumam tas ir par garu. Lūdzu, iekļaujieties 2000 rakstzīmēs, pārējo varēsiet atsūtīt vēlāk.",
    phone: "Jūsu tālruņa numurs?",
    phoneHint: "Nospiediet pogu apakšā vai uzrakstiet numuru. Ja nevēlaties norādīt tālruni, atbildēsim šeit.",
    sharePhone: "📱 Nosūtīt manu numuru",
    noPhone: "Bez tālruņa, atbildiet šeit",
    phoneSaved: "📞 Numurs saglabāts",
    answerHere: "💬 Atbildēsim šajā čatā",
    consent: 'Nospiežot pogu, jūs piekrītat, ka apstrādāsim jūsu datus, lai atbildētu uz pieteikumu, saskaņā ar <a href="{link}">privātuma politiku</a>.',
    agreeSend: "✅ Piekrītu, nosūtīt",
    sentText: "Pieteikuma numurs: {ref}. Tas vēl nav apstiprinājums: mēs pārbaudīsim grafiku, un atbildi saņemsiet šajā čatā.",
    stopped: "Pieteikums atcelts, nekas netika nosūtīts.",
    mine: "🗂 Mani pieteikumi",
    mineEmpty: "Šajā čatā vēl nav nosūtīts neviens pieteikums.",
    change: "Vēlaties pārcelt vai atcelt? Vienkārši uzrakstiet šeit.",
  },
  en: {
    intro: "<b>Book a session</b>\n\nWhat are we working on? A few short questions will follow.",
    service: "Choose a service:",
    onSite: "Book on the website",
    back: "‹ Back",
    cancel: "✕ Cancel",
    earlier: "‹ Earlier",
    later: "Later ›",
    freeOnly: "Only free days are shown.",
    taskHint: "Reply with one message. A couple of sentences is enough.",
    textOnly: "Please describe the task in text. You can send files and voice messages here after the request.",
    tooLong: "That's too long for a request. Please keep it within 2000 characters; details can follow later.",
    phone: "Your phone number?",
    phoneHint: "Tap the button below or type the number. You can skip it, then we'll answer here.",
    sharePhone: "📱 Send my number",
    noPhone: "No phone, answer here",
    phoneSaved: "📞 Number saved",
    answerHere: "💬 We'll answer in this chat",
    consent: 'By pressing the button you agree to the processing of your data to answer this request, under the <a href="{link}">privacy policy</a>.',
    agreeSend: "✅ I agree, send",
    sentText: "Your request number: {ref}. This is not a confirmation yet: we'll check the schedule and answer in this chat.",
    stopped: "Request cancelled, nothing was sent.",
    mine: "🗂 My requests",
    mineEmpty: "No requests from this chat yet.",
    change: "Need to move or cancel it? Just write here.",
  },
};

export const statusTexts: Record<Locale, Record<BookingStatus, string>> = {
  ru: { NEW: "⏳ Ждёт ответа студии", IN_REVIEW: "👀 Студия рассматривает", CONFIRMED: "✅ Подтверждена", REJECTED: "✖️ Не получилось принять", CANCELLED: "✖️ Отменена", COMPLETED: "🏁 Завершена" },
  lv: { NEW: "⏳ Gaida studijas atbildi", IN_REVIEW: "👀 Studija izskata", CONFIRMED: "✅ Apstiprināts", REJECTED: "✖️ Diemžēl nevaram pieņemt", CANCELLED: "✖️ Atcelts", COMPLETED: "🏁 Pabeigts" },
  en: { NEW: "⏳ Waiting for the studio", IN_REVIEW: "👀 Under review", CONFIRMED: "✅ Confirmed", REJECTED: "✖️ Not accepted", CANCELLED: "✖️ Cancelled", COMPLETED: "🏁 Completed" },
};

/** For the owner (the admin side of the project is in Russian). */
export const ownerTexts = {
  linked:
    "✅ <b>Готово, Telegram подключён к сайту</b>\n\nСюда придут новые заявки и вопросы клиентов. Подтвердить или отклонить заявку можно кнопкой под ней.\nЧтобы ответить клиенту, нажмите «Ответить» на его сообщении и напишите текст.\n\n/menu откроет меню: в нём «Заявки и расписание», где запись можно перенести или отменить.",
  badCode: "Ссылка устарела. Нажмите кнопку в админке ещё раз (раздел «Интеграции»).",
  howToReply: "Чтобы ответить клиенту, нажмите «Ответить» на его сообщении. Просто сообщение сюда никому не отправляется.",
  unknown: "Не знаю, кому это передать: сообщение слишком старое или пришло не от клиента.",
  delivered: "✅ Ответ отправлен клиенту.",
  blocked: "⚠️ Не доставлено: клиент закрыл этот чат. Попробуйте связаться с ним другим способом.",
  failed: "⚠️ Не доставлено: Telegram не принял сообщение. Попробуйте ещё раз.",
  requests: "🗂 Заявки и расписание",
  openBooking: "Открыть заявку",
  /** `name` and `text` come already escaped. */
  question: (name: string, username: string | undefined, locale: Locale, text?: string) =>
    `💬 <b>${name}</b>${username ? ` @${username}` : ""} · ${locale.toUpperCase()}\n` +
    (text ? `<blockquote>${text}</blockquote>\n` : "\n") +
    "<i>Чтобы ответить, нажмите «Ответить» на этом сообщении.</i>",
};
