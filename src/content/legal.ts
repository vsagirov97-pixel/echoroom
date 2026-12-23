/**
 * DRAFT legal texts. They describe how the site is built to handle data, and mark
 * every fact only the owner can supply with [ … ]. They are NOT legal advice and
 * must be reviewed by a lawyer before launch.
 */
import type { Locale } from "@/i18n/config";
import { GA_ID } from "@/lib/ga";

type Section = { h: string; p: string[] };
type Doc = Record<Locale, Section[]>;

export const privacyPolicy: Doc = {
  ru: [
    { h: "1. Кто обрабатывает данные", p: ["Контролёр данных: [наименование юридического лица / ИП, регистрационный номер, адрес]. Контакт по вопросам данных: [email]."] },
    { h: "2. Какие данные мы собираем", p: ["Данные из форм заявок: имя, телефон, email, предпочтительный способ связи, описание задачи и комментарии.", "Если вы пишете нашему боту в Telegram: ваше имя и сообщения передаются сотруднику студии в Telegram. На сайте хранятся номер чата и выбранный язык, а заявка, отправленная через бота, хранится так же, как заявка с сайта. Незаконченная заявка удаляется в течение двух суток.", "Технические данные: обезличенный IP-адрес для защиты от спама, данные о согласии на cookie."] },
    { h: "3. Цели и правовые основания", p: ["Ответ на заявку и подготовка к оказанию услуги — шаги по запросу субъекта до заключения договора (ст. 6(1)(b) GDPR).", "Защита сайта от злоупотреблений — законный интерес (ст. 6(1)(f) GDPR).", "Аналитика — только с вашего согласия (ст. 6(1)(a) GDPR)."] },
    { h: "4. Сроки хранения", p: ["Заявки — [24] месяца после завершения работы, отклонённые и отменённые заявки — [6] месяцев, после чего данные автоматически обезличиваются. Сроки уточняются владельцем."] },
    { h: "5. Получатели данных", p: ["Поставщики хостинга, электронной почты и хранения файлов, действующие по нашему поручению: [список поставщиков и стран размещения].", "Telegram: через него сотрудник студии получает новые заявки и вопросы, заданные боту."] },
    { h: "6. Ваши права", p: ["Вы можете запросить доступ к своим данным, их исправление, удаление, ограничение обработки, переносимость, а также отозвать согласие. Напишите на [email]. Вы также вправе подать жалобу в Государственную инспекцию данных Латвии (Datu valsts inspekcija)."] },
  ],
  lv: [
    { h: "1. Kas apstrādā datus", p: ["Datu pārzinis: [juridiskās personas nosaukums, reģistrācijas numurs, adrese]. Saziņai par datu apstrādi: [e-pasts]."] },
    { h: "2. Kādus datus mēs vācam", p: ["Pieteikumu veidlapu dati: vārds, tālrunis, e-pasts, vēlamais saziņas veids, ieceres apraksts un komentāri.", "Ja rakstāt mūsu Telegram botam: jūsu vārds un ziņas tiek nodotas studijas darbiniekam Telegram. Vietnē tiek glabāts čata numurs un izvēlētā valoda, bet caur botu nosūtīts pieteikums tiek glabāts tāpat kā pieteikums no vietnes. Nepabeigts pieteikums tiek dzēsts divu diennakšu laikā.", "Tehniskie dati: anonimizēta IP adrese aizsardzībai pret surogātpastu, dati par piekrišanu sīkdatnēm."] },
    { h: "3. Mērķi un tiesiskais pamats", p: ["Atbilde uz pieteikumu un sagatavošanās pakalpojuma sniegšanai — pasākumi pēc datu subjekta pieprasījuma pirms līguma noslēgšanas (VDAR 6. panta 1. punkta b) apakšpunkts).", "Vietnes aizsardzība pret ļaunprātīgu izmantošanu — leģitīmās intereses (VDAR 6. panta 1. punkta f) apakšpunkts).", "Analītika — tikai ar jūsu piekrišanu (VDAR 6. panta 1. punkta a) apakšpunkts)."] },
    { h: "4. Glabāšanas termiņi", p: ["Pieteikumi — [24] mēneši pēc darba pabeigšanas, noraidītie un atceltie pieteikumi — [6] mēneši, pēc tam dati tiek automātiski anonimizēti. Termiņus precizē īpašnieks."] },
    { h: "5. Datu saņēmēji", p: ["Vietnes mitināšanas, e-pasta un failu glabāšanas pakalpojumu sniedzēji, kas darbojas mūsu uzdevumā: [pakalpojumu sniedzēju un izvietošanas valstu saraksts].", "Telegram: ar tā starpniecību studijas darbinieks saņem jaunos pieteikumus un botam uzdotos jautājumus."] },
    { h: "6. Jūsu tiesības", p: ["Jūs varat pieprasīt piekļuvi saviem datiem, to labošanu, dzēšanu, apstrādes ierobežošanu, pārnesamību, kā arī atsaukt piekrišanu. Rakstiet uz [e-pasts]. Jums ir tiesības iesniegt sūdzību Datu valsts inspekcijā."] },
  ],
  en: [
    { h: "1. Who processes your data", p: ["Data controller: [legal entity name, registration number, address]. Data protection contact: [email]."] },
    { h: "2. What we collect", p: ["Request form data: name, phone, email, preferred contact method, task description and comments.", "If you write to our Telegram bot: your name and messages are passed to a member of the studio in Telegram. The website stores the chat number and the chosen language; a request sent through the bot is stored like one sent on the website. An unfinished request is deleted within two days.", "Technical data: an anonymised IP address for spam protection and your cookie consent choice."] },
    { h: "3. Purposes and legal bases", p: ["Responding to your request and preparing the service — steps at your request prior to a contract (Art. 6(1)(b) GDPR).", "Protecting the site from abuse — legitimate interest (Art. 6(1)(f) GDPR).", "Analytics — only with your consent (Art. 6(1)(a) GDPR)."] },
    { h: "4. Retention", p: ["Requests — [24] months after the work is completed; rejected and cancelled requests — [6] months, after which data is automatically anonymised. Periods to be confirmed by the owner."] },
    { h: "5. Recipients", p: ["Hosting, email and file storage providers acting on our behalf: [list of providers and hosting countries].", "Telegram: a member of the studio receives new requests and questions sent to the bot through it."] },
    { h: "6. Your rights", p: ["You may request access, rectification, erasure, restriction, portability, and withdraw consent at any time. Write to [email]. You also have the right to lodge a complaint with the Latvian Data State Inspectorate (Datu valsts inspekcija)."] },
  ],
};

/** With analytics switched on the text names the service; without it, says plainly that there is none. */
const analytics = (on: string, off: string) => (GA_ID ? on : off);
const onlyWithAnalytics = (s: Section) => (GA_ID ? [s] : []);

export const cookiePolicy: Doc = {
  ru: [
    { h: "Необходимые cookie", p: ["consent — хранит ваш выбор по cookie (6 месяцев).", "locale — запоминает выбранный язык (12 месяцев).", "Сессионная cookie администратора — только в панели управления."] },
    { h: "Аналитические cookie", p: [analytics("Загружаются только после вашего согласия. Используемый сервис: Google Analytics 4 (_ga, _ga_*, до 2 лет).", "Сейчас аналитика на сайте не подключена, такие cookie не используются.")] },
    ...onlyWithAnalytics({ h: "Как изменить выбор", p: ["Нажмите «Настройки cookie» внизу любой страницы."] }),
  ],
  lv: [
    { h: "Nepieciešamās sīkdatnes", p: ["consent — saglabā jūsu sīkdatņu izvēli (6 mēneši).", "locale — atceras izvēlēto valodu (12 mēneši).", "Administratora sesijas sīkdatne — tikai vadības panelī."] },
    { h: "Analītikas sīkdatnes", p: [analytics("Tiek ielādētas tikai pēc jūsu piekrišanas. Izmantotais pakalpojums: Google Analytics 4 (_ga, _ga_*, līdz 2 gadiem).", "Pašlaik vietnē analītika nav pieslēgta, šādas sīkdatnes netiek izmantotas.")] },
    ...onlyWithAnalytics({ h: "Kā mainīt izvēli", p: ["Noklikšķiniet uz „Sīkdatņu iestatījumi” jebkuras lapas apakšā."] }),
  ],
  en: [
    { h: "Necessary cookies", p: ["consent — stores your cookie choice (6 months).", "locale — remembers your language (12 months).", "Administrator session cookie — admin panel only."] },
    { h: "Analytics cookies", p: [analytics("Loaded only after you consent. Service used: Google Analytics 4 (_ga, _ga_*, up to 2 years).", "Analytics is currently not connected on this site, so no such cookies are used.")] },
    ...onlyWithAnalytics({ h: "Changing your choice", p: ["Click “Cookie settings” at the bottom of any page."] }),
  ],
};
