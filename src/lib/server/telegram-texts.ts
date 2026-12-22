import type { Locale } from "@/i18n/config";

/** What the bot says. Prices, questions and contacts come from the admin panel, never from here. */
export const chooseLanguage = "Выберите язык · Izvēlieties valodu · Choose a language";
export const languageNames: Record<Locale, string> = { ru: "Русский", lv: "Latviešu", en: "English" };

type Texts = Record<
  | "hello" | "prices" | "book" | "faq" | "contacts" | "ask" | "language" | "back" | "faqTitle" | "faqEmpty" | "contactsEmpty" | "bookText" | "askText"
  | "sent" | "tooMany" | "unavailable" | "phone" | "address" | "hours" | "menuCommand" | "description",
  string
>;

export const texts: Record<Locale, Texts> = {
  ru: {
    hello: "Здравствуйте! Это бот студии {site}. Выберите, что вас интересует, или просто напишите свой вопрос.",
    prices: "Услуги и цены",
    book: "Записаться",
    faq: "Частые вопросы",
    contacts: "Контакты",
    ask: "Задать вопрос",
    language: "Язык",
    back: "В меню",
    faqTitle: "Нажмите номер вопроса:",
    faqEmpty: "Здесь пока нет ответов. Напишите свой вопрос, и мы ответим.",
    contactsEmpty: "Контакты пока не заполнены. Напишите прямо сюда, и мы ответим.",
    bookText: "Выберите услугу и удобное время на сайте. Мы проверим расписание и подтвердим запись лично.",
    askText: "Напишите вопрос одним или несколькими сообщениями. Можно прислать голосовое или файл. Вопрос и ваше имя в Telegram увидит сотрудник студии, ответ придёт сюда.",
    sent: "Вопрос передан студии. Ответ придёт в этот чат.",
    tooMany: "Слишком много сообщений подряд. Подождите немного и напишите снова.",
    unavailable: "Сейчас не получилось передать вопрос. Оставьте, пожалуйста, заявку на сайте.",
    phone: "Телефон",
    address: "Адрес",
    hours: "Часы работы",
    menuCommand: "Главное меню",
    description: "Цены, запись и ответы на вопросы студии {site}. Нажмите «Старт».",
  },
  lv: {
    hello: "Labdien! Šis ir studijas {site} bots. Izvēlieties, kas jūs interesē, vai vienkārši uzrakstiet savu jautājumu.",
    prices: "Pakalpojumi un cenas",
    book: "Pieteikties",
    faq: "Biežāk uzdotie jautājumi",
    contacts: "Kontakti",
    ask: "Uzdot jautājumu",
    language: "Valoda",
    back: "Uz izvēlni",
    faqTitle: "Nospiediet jautājuma numuru:",
    faqEmpty: "Šeit vēl nav atbilžu. Uzrakstiet savu jautājumu, un mēs atbildēsim.",
    contactsEmpty: "Kontakti vēl nav aizpildīti. Rakstiet tieši šeit, un mēs atbildēsim.",
    bookText: "Izvēlieties pakalpojumu un ērtu laiku vietnē. Mēs pārbaudīsim grafiku un apstiprināsim pieteikumu personīgi.",
    askText: "Uzrakstiet jautājumu vienā vai vairākās ziņās. Varat sūtīt arī balss ziņu vai failu. Jautājumu un jūsu vārdu Telegram redzēs studijas darbinieks, atbilde pienāks šeit.",
    sent: "Jautājums nodots studijai. Atbilde pienāks šajā čatā.",
    tooMany: "Pārāk daudz ziņu pēc kārtas. Lūdzu, nedaudz uzgaidiet un rakstiet vēlreiz.",
    unavailable: "Šobrīd neizdevās nodot jautājumu. Lūdzu, atstājiet pieteikumu vietnē.",
    phone: "Tālrunis",
    address: "Adrese",
    hours: "Darba laiks",
    menuCommand: "Galvenā izvēlne",
    description: "Studijas {site} cenas, pieteikšanās un atbildes uz jautājumiem. Nospiediet “Sākt”.",
  },
  en: {
    hello: "Hello! This is the {site} studio bot. Choose what you need, or just type your question.",
    prices: "Services and prices",
    book: "Book",
    faq: "FAQ",
    contacts: "Contacts",
    ask: "Ask a question",
    language: "Language",
    back: "Menu",
    faqTitle: "Tap the number of a question:",
    faqEmpty: "There are no answers here yet. Type your question and we will reply.",
    contactsEmpty: "Contacts haven't been added yet. Write to us right here and we will reply.",
    bookText: "Choose a service and a time on the website. We will check the schedule and confirm the booking personally.",
    askText: "Type your question in one or more messages. A voice message or a file is fine too. A member of the studio will see it along with your Telegram name, and the answer will arrive here.",
    sent: "Your question has been passed to the studio. The answer will arrive in this chat.",
    tooMany: "Too many messages in a row. Please wait a little and write again.",
    unavailable: "We couldn't pass on your question right now. Please send a request on the website.",
    phone: "Phone",
    address: "Address",
    hours: "Opening hours",
    menuCommand: "Main menu",
    description: "Prices, booking and answers from the {site} studio. Press Start.",
  },
};

/** For the owner (the admin side of the project is in Russian). */
export const ownerTexts = {
  linked: "Готово: этот Telegram подключён к сайту.\n\nСюда будут приходить новые заявки и вопросы клиентов. Чтобы ответить клиенту, нажмите «Ответить» на его сообщении и напишите текст.\n\nКоманда /menu покажет, что видят клиенты.",
  badCode: "Ссылка устарела. Нажмите кнопку в админке ещё раз (раздел «Интеграции»).",
  howToReply: "Чтобы ответить клиенту, нажмите «Ответить» на его сообщении. Просто сообщение сюда никому не отправляется.",
  unknown: "Не знаю, кому это передать: сообщение слишком старое или пришло не от клиента.",
  delivered: "Ответ отправлен клиенту.",
  blocked: "Не доставлено: клиент остановил бота. Попробуйте связаться с ним другим способом.",
  failed: "Не доставлено: Telegram не принял сообщение. Попробуйте ещё раз.",
  question: (name: string, username: string | undefined, locale: Locale) =>
    `Вопрос клиента: ${name}${username ? ` (@${username})` : ""}, язык ${locale.toUpperCase()}\nЧтобы ответить, нажмите «Ответить» на этом сообщении.`,
};
