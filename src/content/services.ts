import type { Locale } from "@/i18n/config";
/**
 * Categories (structural, tied to URLs) + the INITIAL service list.
 * Services live in the database and are edited in Admin → Services; `seedServices`
 * is only used by `prisma/seed.ts` to create the first rows. The public site and the
 * booking API read services from the database (src/lib/server/content.ts).
 *
 * PRICES: only the starting prices given in the brief are used
 * (vocal recording from 30 €/h, vocal processing from 30 €, vocal mixing from 50 €, mastering from 50 €).
 * They are all `draft: true` until the owner confirms them. Everything else is "individual".
 */
import type { ServiceCategory, ServiceItem } from "./types";

const RECORDING_HOURLY = { type: "from", amount: 3000, unit: "hour", draft: true } as const;
const PROCESSING_FROM = { type: "from", amount: 3000, unit: "track", draft: true } as const;
const MIXING_FROM = { type: "from", amount: 5000, unit: "track", draft: true } as const;
const MASTERING_FROM = { type: "from", amount: 5000, unit: "track", draft: true } as const;
const INDIVIDUAL = { type: "individual", draft: true } as const;

const sessionDuration = {
  ru: "Почасовая сессия, минимум 1 час",
  lv: "Samaksa par stundu, vismaz 1 stunda",
  en: "Hourly session, 1 hour minimum",
};
const agreedDuration = {
  ru: "Срок согласовывается после обсуждения",
  lv: "Par termiņu vienojamies individuāli",
  en: "Timeline agreed after a consultation",
};

const recordingIncludes = [
  { ru: "Время в записывающей комнате со звукорежиссёром", lv: "Laiks ierakstu telpā kopā ar skaņu režisoru", en: "Time in the live room with an engineer" },
  { ru: "Подготовка микрофона и наушников под ваш голос", lv: "Jūsu balsij piemeklēts mikrofons un ērta skaņa austiņās", en: "Microphone and headphone setup for your voice" },
  { ru: "Несколько дублей и подсказки по исполнению", lv: "Vairāki ieraksta varianti un padomi par izpildījumu", en: "Multiple takes and performance guidance" },
  { ru: "Передача исходных дорожек после сессии", lv: "Neapstrādāti ieraksta celiņi pēc sesijas", en: "Raw tracks delivered after the session" },
];

export const categories: ServiceCategory[] = [
  {
    id: "vocal",
    icon: "mic",
    bookingMode: "calendar",
    title: { ru: "Запись вокала", lv: "Vokāla ierakstīšana", en: "Vocal recording" },
    tagline: {
      ru: "Под готовый минус, соло, дуэтом или с бэк-вокалом",
      lv: "Ar gatavu fonogrammu, solo, duetā vai ar pavadvokālu",
      en: "Over a backing track, solo, as a duet or with backing vocals",
    },
    intro: {
      ru: "Приходите с минусом или с идеей — мы поможем раскрыться у микрофона, подскажем по подаче и запишем столько дублей, сколько нужно для живого и уверенного результата.",
      lv: "Nāciet ar fonogrammu vai ideju — palīdzēsim brīvi justies pie mikrofona, dosim padomus un ierakstīsim tik reižu, cik vajadzīgs dzīvam un pārliecinošam rezultātam.",
      en: "Bring a backing track or just an idea — we'll help you feel at ease at the mic, guide your delivery and record as many takes as it takes to get a confident, living performance.",
    },
    note: {
      ru: "Профессиональный вокальный опыт не нужен. Можно прийти и впервые: режиссёр сессии подскажет, как дышать, где взять паузу и как звучать увереннее.",
      lv: "Dziedātāja pieredze nav vajadzīga, droši nāciet arī pirmo reizi: skaņu režisors pastāstīs, kā elpot, kur ieturēt pauzi un kā skanēt pārliecinošāk.",
      en: "No professional singing experience needed. First-timers are welcome: the session producer will help with breathing, phrasing and sounding more confident.",
    },
  },
  {
    id: "mixing",
    icon: "sliders",
    bookingMode: "order",
    title: { ru: "Обработка и сведение", lv: "Apstrāde un miksēšana", en: "Mixing & mastering" },
    tagline: {
      ru: "Чистый, ровный и современный звук вашего трека",
      lv: "Tīrs, līdzsvarots un mūsdienīgs jūsu dziesmas skanējums",
      en: "A clean, balanced, modern sound for your track",
    },
    intro: {
      ru: "Обработка делает запись чистой и ровной, сведение соединяет голос и музыку в единое целое, мастеринг готовит трек к публикации на стримингах. Объясняем каждый шаг простыми словами.",
      lv: "Apstrāde padara ierakstu tīru un vienmērīgu, miksēšana apvieno balsi un mūziku vienotā veselumā, bet masterings sagatavo dziesmu publicēšanai straumēšanas platformās. Katru soli izskaidrojam vienkāršā valodā.",
      en: "Processing makes a recording clean and even, mixing blends voice and music into one piece, and mastering prepares the track for streaming platforms. We explain every step in plain language.",
    },
    note: {
      ru: "Можно прислать уже записанный вокал или проект — календарь не нужен, достаточно оформить заказ.",
      lv: "Varat atsūtīt jau ierakstītu vokālu vai projektu. Laiks studijā nav jārezervē — pietiek nosūtīt pieteikumu.",
      en: "You can send vocals or a project you've already recorded — no calendar needed, just place an order.",
    },
  },
  {
    id: "repertoire",
    icon: "listMusic",
    bookingMode: "project",
    title: { ru: "Подбор репертуара", lv: "Repertuāra izvēle", en: "Song selection" },
    tagline: {
      ru: "Поможем выбрать песню под ваш голос и задачу",
      lv: "Palīdzēsim izvēlēties dziesmu jūsu balsij un mērķim",
      en: "We'll help you pick a song that suits your voice and goal",
    },
    intro: {
      ru: "Хотите записать песню, но не знаете какую? Подберём композиции под тембр и диапазон голоса, жанр, язык и настроение — для подарка, конкурса или первого релиза.",
      lv: "Gribat ierakstīt dziesmu, bet nezināt, kuru? Piemeklēsim dziesmas atbilstoši balss tembram un diapazonam, žanram, valodai un noskaņai — dāvanai, konkursam vai pirmajam publicētajam ierakstam.",
      en: "Want to record a song but not sure which one? We'll suggest songs that fit your timbre and range, genre, language and mood — for a gift, a contest or your first release.",
    },
    note: {
      ru: "Подбор существующих песен не даёт права на их коммерческое использование. Если вы планируете публиковать или продавать запись кавера, вопросы авторских прав и лицензий согласовываются отдельно.",
      lv: "Izvēloties jau esošu dziesmu, jūs neiegūstat tiesības to izmantot komerciāli. Ja plānojat publicēt vai pārdot kaverversijas ierakstu, par autortiesībām un licencēm jāvienojas atsevišķi.",
      en: "Choosing an existing song does not grant rights to use it commercially. If you plan to publish or sell a cover recording, copyright and licensing are arranged separately.",
    },
  },
  {
    id: "composition",
    icon: "music",
    bookingMode: "project",
    title: { ru: "Написание музыки", lv: "Mūzikas komponēšana", en: "Music composition" },
    tagline: {
      ru: "Оригинальная музыка с нуля под вашу идею",
      lv: "Oriģinālmūzika jūsu idejai",
      en: "Original music from scratch, built around your idea",
    },
    intro: {
      ru: "Опишите настроение, стиль и пару референсов — мы предложим мелодию и музыкальную основу, а затем доведём идею до законченной композиции.",
      lv: "Aprakstiet noskaņu un stilu un atsūtiet dažas dziesmas kā piemērus — piedāvāsim melodiju un muzikālo pamatu, ko attīstīsim līdz gatavai kompozīcijai.",
      en: "Describe the mood, style and a couple of references — we'll propose a melody and a musical foundation, then develop the idea into a finished composition.",
    },
  },
  {
    id: "arrangement",
    icon: "layers",
    bookingMode: "project",
    title: { ru: "Аранжировки", lv: "Aranžējumi", en: "Arrangements" },
    tagline: {
      ru: "Полноценное звучание в нужном жанре",
      lv: "Pilnvērtīgs skanējums izvēlētajā žanrā",
      en: "A full production in the genre you need",
    },
    intro: {
      ru: "Превратим мелодию или набросок под гитару в полноценный трек: ритм, бас, гармония, инструменты и звуковой дизайн в выбранном жанре.",
      lv: "Pārvērtīsim melodiju vai ģitāras skici pilnvērtīgā dziesmā: ritms, bass, harmonija, instrumenti un skaņas dizains izvēlētajā žanrā.",
      en: "We turn a melody or a guitar sketch into a complete track: rhythm, bass, harmony, instruments and sound design in the genre you choose.",
    },
  },
  {
    id: "lyrics",
    icon: "penLine",
    bookingMode: "project",
    title: { ru: "Написание текстов", lv: "Dziesmu teksti", en: "Lyrics writing" },
    tagline: {
      ru: "Оригинальный текст песни на вашу тему",
      lv: "Oriģināls dziesmas teksts par jūsu izvēlētu tēmu",
      en: "Original song lyrics on your theme",
    },
    intro: {
      ru: "Напишем текст с нуля или по вашей идее, подстроим его под мелодию и настроение песни. Можно работать вместе — шаг за шагом, с правками.",
      lv: "Uzrakstīsim jaunu tekstu, arī pēc jūsu idejas, un pielāgosim to melodijai un dziesmas noskaņai. Varam strādāt kopā soli pa solim un tekstu pilnveidot.",
      en: "We write lyrics from scratch or from your idea and fit them to the melody and mood of the song. We can also co-write — step by step, with revisions.",
    },
  },
  {
    id: "fullProduction",
    icon: "sparkles",
    bookingMode: "project",
    title: { ru: "Песня под ключ", lv: "Dziesma no idejas līdz gatavam ierakstam", en: "Full song production" },
    tagline: {
      ru: "От идеи до готового трека — весь путь с одной командой",
      lv: "No idejas līdz gatavai dziesmai — visu paveic viena komanda",
      en: "From idea to finished track — the whole journey with one team",
    },
    intro: {
      ru: "Мы сопровождаем проект целиком: от первого разговора об идее до мастеринга и передачи готового материала. Состав работ определяется под вашу задачу — не все этапы обязательны.",
      lv: "Esam kopā ar jums visā projekta gaitā: no pirmās sarunas par ideju līdz masteringam un gatavam ierakstam. Darba apjoms ir atkarīgs no jūsu mērķa — ne visi posmi ir obligāti.",
      en: "We guide the whole project: from the first conversation about your idea to mastering and delivery of the finished material. The scope is shaped around your goal — not every stage is required.",
    },
  },
];

const s = (item: ServiceItem) => item;

export const seedServices: ServiceItem[] = [
  // ——— Vocal recording ———
  s({
    id: "vocal-backing-track",
    categoryId: "vocal",
    popular: true,
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись вокала под готовый минус", lv: "Vokāla ieraksts ar gatavu fonogrammu", en: "Vocals over your backing track" },
    description: {
      ru: "Самый частый формат: вы приносите минусовку, мы записываем ваш голос в акустически подготовленной комнате.",
      lv: "Populārākais variants: jūs atnesat fonogrammu, un mēs ierakstām jūsu balsi akustiski sagatavotā telpā.",
      en: "Our most common format: you bring the instrumental, we record your voice in an acoustically treated room.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-solo",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись сольного вокала", lv: "Solo vokāla ieraksts", en: "Solo vocal recording" },
    description: {
      ru: "Запись основной вокальной партии для вашей песни — с вниманием к интонации, дикции и эмоции.",
      lv: "Ierakstām jūsu dziesmas galveno vokāla partiju, pievēršot uzmanību intonācijai, dikcijai un emocijām.",
      en: "Recording the lead vocal for your song, with attention to pitch, diction and emotion.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-multitrack",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись нескольких вокальных партий", lv: "Vairāku vokālo partiju ieraksts", en: "Multiple vocal parts" },
    description: {
      ru: "Даблы, гармонии, подголоски — записываем слои, которые делают вокал объёмным.",
      lv: "Dublējumi, harmonijas, pavadbalsis — ierakstām slāņus, kas piešķir vokālam apjomu.",
      en: "Doubles, harmonies and ad-libs — we record the layers that make a vocal sound full.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-backing",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись бэк-вокала", lv: "Pavadvokāla ieraksts", en: "Backing vocals" },
    description: {
      ru: "Бэк-вокал для вашего трека: от лёгкой поддержки в припеве до плотного хорового звучания.",
      lv: "Pavadvokāls jūsu dziesmai: no viegla atbalsta piedziedājumā līdz blīvam kora skanējumam.",
      en: "Backing vocals for your track, from a light lift in the chorus to a dense choir-like sound.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-duet",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись дуэта", lv: "Dueta ieraksts", en: "Duet recording" },
    description: {
      ru: "Запись двух исполнителей — по очереди или вместе — с балансом голосов в финальном треке.",
      lv: "Ierakstām divus izpildītājus kopā vai pēc kārtas un līdzsvarojam balsis gatavajā dziesmā.",
      en: "Recording two singers — one after another or together — balanced in the final track.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-cover",
    categoryId: "vocal",
    popular: true,
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись кавера", lv: "Kaverversijas ieraksts", en: "Cover recording" },
    description: {
      ru: "Запишите любимую песню своим голосом. Если пока не выбрали композицию — поможем с подбором репертуара.",
      lv: "Ierakstiet mīļāko dziesmu savā balsī. Ja dziesma vēl nav izvēlēta, palīdzēsim ar repertuāra izvēli.",
      en: "Record a favourite song in your own voice. Haven't picked one yet? Our song selection service can help.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-greeting",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Поздравительная песня", lv: "Apsveikuma dziesma", en: "Greeting song" },
    description: {
      ru: "Песня в подарок на день рождения, свадьбу или юбилей — запоминающийся и очень личный сюрприз.",
      lv: "Dziesma dāvanā dzimšanas dienā, kāzās vai jubilejā — neaizmirstams un ļoti personisks pārsteigums.",
      en: "A song as a gift for a birthday, wedding or anniversary — a memorable and very personal surprise.",
    },
    includes: recordingIncludes,
  }),
  s({
    id: "vocal-beginners",
    categoryId: "vocal",
    bookingMode: "calendar",
    price: RECORDING_HOURLY,
    duration: sessionDuration,
    title: { ru: "Запись для начинающих", lv: "Ieraksts iesācējiem", en: "First-time recording" },
    description: {
      ru: "Спокойный темп, больше времени на подготовку и объяснение каждого шага. Идеально для первой записи.",
      lv: "Mierīgs temps, vairāk laika, lai sagatavotos un izprastu katru soli. Ideāli piemērots pirmajam ierakstam.",
      en: "A calm pace, more time to warm up and every step explained. Ideal for your first recording.",
    },
    includes: recordingIncludes,
  }),

  // ——— Processing & mixing ———
  s({
    id: "vocal-processing",
    categoryId: "mixing",
    popular: true,
    bookingMode: "order",
    price: PROCESSING_FROM,
    duration: agreedDuration,
    title: { ru: "Обработка вокала", lv: "Vokāla apstrāde", en: "Vocal processing" },
    description: {
      ru: "Убираем шумы, вдохи и щелчки, выравниваем громкость и тембр — голос звучит чисто и собранно.",
      lv: "Noņemam trokšņus, ieelpas un klikšķus, izlīdzinām skaļumu un tembru — balss skan tīri un līdzsvaroti.",
      en: "We remove noise, breaths and clicks and even out level and tone, so the voice sounds clean and focused.",
    },
    includes: [
      { ru: "Чистка от шумов и лишних звуков", lv: "Trokšņu un lieko skaņu noņemšana", en: "Noise and artefact cleanup" },
      { ru: "Выравнивание громкости и тембра", lv: "Skaļuma un tembra izlīdzināšana", en: "Level and tone balancing" },
      { ru: "Одна итерация правок", lv: "Viena labojumu kārta", en: "One round of revisions" },
    ],
  }),
  s({
    id: "pitch-correction",
    categoryId: "mixing",
    bookingMode: "order",
    price: PROCESSING_FROM,
    duration: agreedDuration,
    title: { ru: "Коррекция интонации", lv: "Intonācijas korekcija", en: "Pitch correction" },
    description: {
      ru: "Аккуратно подтягиваем неточные ноты, сохраняя естественность голоса. Без «роботизированного» эффекта, если вы его не просите.",
      lv: "Uzmanīgi koriģējam neprecīzās notis, saglabājot balss dabiskumu. Bez „robota” efekta, ja vien jūs to nevēlaties.",
      en: "We gently fix off-pitch notes while keeping the voice natural — no robotic effect unless you want one.",
    },
    includes: [
      { ru: "Ручная правка нот", lv: "Nošu manuāla korekcija", en: "Manual note-by-note editing" },
      { ru: "Сохранение живой подачи", lv: "Dzīva izpildījuma saglabāšana", en: "Natural performance preserved" },
    ],
  }),
  s({
    id: "timing-correction",
    categoryId: "mixing",
    bookingMode: "order",
    price: PROCESSING_FROM,
    duration: agreedDuration,
    title: { ru: "Коррекция тайминга", lv: "Ritma korekcija", en: "Timing correction" },
    description: {
      ru: "Попадаем в ритм: выравниваем фразы и слоги относительно музыки, чтобы вокал «сидел» в треке.",
      lv: "Saskaņojam frāzes un zilbes ar mūziku, lai vokāls precīzi iekļautos dziesmas ritmā.",
      en: "We line up phrases and syllables with the music so the vocal sits tightly in the groove.",
    },
    includes: [
      { ru: "Выравнивание фраз по сетке", lv: "Frāžu izlīdzināšana pēc ritma", en: "Phrase alignment to the beat" },
      { ru: "Синхронизация даблов и бэков", lv: "Dublējumu un pavadvokāla sinhronizācija", en: "Doubles and backing vocals synced" },
    ],
  }),
  s({
    id: "vocal-effects",
    categoryId: "mixing",
    bookingMode: "order",
    price: PROCESSING_FROM,
    duration: agreedDuration,
    title: { ru: "Вокальные эффекты", lv: "Vokāla efekti", en: "Vocal effects" },
    description: {
      ru: "Реверберация, дилэй, сатурация и творческие эффекты — создаём пространство и характер голоса.",
      lv: "Reverberācija, atbalss, saturācija un radoši efekti — piešķiram balsij telpiskumu un raksturu.",
      en: "Reverb, delay, saturation and creative effects that give the voice space and character.",
    },
    includes: [
      { ru: "Подбор эффектов под жанр", lv: "Efektu izvēle atbilstoši žanram", en: "Effects chosen to suit the genre" },
      { ru: "Автоматизация эффектов по ходу песни", lv: "Efektu automatizācija dziesmas gaitā", en: "Effect automation throughout the song" },
    ],
  }),
  s({
    id: "vocal-mix",
    categoryId: "mixing",
    popular: true,
    bookingMode: "order",
    price: MIXING_FROM,
    duration: agreedDuration,
    title: { ru: "Сведение вокала с минусом", lv: "Vokāla miksēšana ar fonogrammu", en: "Vocal + backing track mix" },
    description: {
      ru: "Соединяем голос и минус так, чтобы они звучали как одна песня: баланс, частоты, пространство.",
      lv: "Saskaņojam balss un fonogrammas skaļumu, frekvences un telpiskumu, lai tās skanētu kā viena dziesma.",
      en: "We blend vocal and instrumental so they sound like one song: balance, frequencies and space.",
    },
    includes: [
      { ru: "Обработка вокала в контексте трека", lv: "Vokāla apstrāde dziesmas kontekstā", en: "Vocal processing in the context of the track" },
      { ru: "Балансировка с минусом", lv: "Balss un fonogrammas līdzsvarošana", en: "Balancing with the instrumental" },
      { ru: "Готовый файл WAV и MP3", lv: "Gatavi WAV un MP3 faili", en: "Final WAV and MP3 files" },
    ],
  }),
  s({
    id: "project-mix",
    categoryId: "mixing",
    bookingMode: "order",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Сведение музыкального проекта", lv: "Mūzikas projekta miksēšana", en: "Full multitrack mix" },
    description: {
      ru: "Сведение многодорожечного проекта: инструменты, вокал, эффекты. Стоимость зависит от количества дорожек и сложности.",
      lv: "Daudzceliņu projekta miksēšana: instrumenti, vokāls, efekti. Cena ir atkarīga no celiņu skaita un sarežģītības.",
      en: "Mixing a multitrack project — instruments, vocals, effects. Price depends on track count and complexity.",
    },
    includes: [
      { ru: "Работа с каждой дорожкой", lv: "Darbs ar katru celiņu", en: "Work on every individual track" },
      { ru: "Согласованное количество правок", lv: "Saskaņots labojumu skaits", en: "An agreed number of revisions" },
    ],
  }),
  s({
    id: "final-polish",
    categoryId: "mixing",
    bookingMode: "order",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Финальная обработка", lv: "Noslēguma apstrāde", en: "Final polish" },
    description: {
      ru: "Доводка уже сведённого трека: тонкая коррекция баланса и тембра перед мастерингом.",
      lv: "Jau samiksētas dziesmas pilnveidošana: smalka līdzsvara un tembra korekcija pirms masteringa.",
      en: "Refining an already-mixed track: subtle balance and tone adjustments before mastering.",
    },
    includes: [
      { ru: "Анализ и рекомендации по миксу", lv: "Miksējuma analīze un ieteikumi", en: "Mix review and recommendations" },
    ],
  }),
  s({
    id: "mastering",
    categoryId: "mixing",
    popular: true,
    bookingMode: "order",
    price: MASTERING_FROM,
    duration: agreedDuration,
    title: { ru: "Мастеринг", lv: "Masterings", en: "Mastering" },
    description: {
      ru: "Последний шаг перед релизом: громкость, ясность и одинаково хорошее звучание на наушниках, в машине и на стримингах.",
      lv: "Pēdējais solis pirms izdošanas: skaļums, skaidrība un vienlīdz labs skanējums austiņās, automašīnā un straumēšanas platformās.",
      en: "The final step before release: loudness, clarity and a sound that translates to headphones, cars and streaming.",
    },
    includes: [
      { ru: "Подготовка к требованиям стримингов", lv: "Sagatavošana straumēšanas platformu prasībām", en: "Prepared for streaming platform standards" },
      { ru: "Файлы WAV и MP3", lv: "WAV un MP3 faili", en: "WAV and MP3 files" },
    ],
  }),

  // ——— Repertoire ———
  s({
    id: "repertoire-selection",
    categoryId: "repertoire",
    popular: true,
    bookingMode: "project",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Подбор песни под голос", lv: "Dziesmas izvēle jūsu balsij", en: "Song matched to your voice" },
    description: {
      ru: "Слушаем ваш голос, определяем комфортный диапазон и предлагаем несколько подходящих песен с учётом жанра, языка и настроения.",
      lv: "Noklausāmies jūsu balsi, nosakām ērto diapazonu un piedāvājam vairākas piemērotas dziesmas atbilstoši žanram, valodai un noskaņai.",
      en: "We listen to your voice, find your comfortable range and suggest a few suitable songs by genre, language and mood.",
    },
    includes: [
      { ru: "Подбор по жанру, языку и настроению", lv: "Izvēle pēc žanra, valodas un noskaņas", en: "Selection by genre, language and mood" },
      { ru: "Проверка тональности под ваш диапазон", lv: "Tonalitātes pārbaude jūsu diapazonam", en: "Key checked against your range" },
      { ru: "Консультация по выбору", lv: "Konsultācija par izvēli", en: "Consultation on the final choice" },
    ],
  }),

  // ——— Composition ———
  s({
    id: "composition",
    categoryId: "composition",
    bookingMode: "project",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Музыкальная композиция с нуля", lv: "Oriģināla kompozīcija", en: "Original composition" },
    description: {
      ru: "Мелодия, гармония и музыкальная основа по вашему описанию и референсам.",
      lv: "Melodija, harmonija un muzikālais pamats pēc jūsu apraksta un dziesmu piemēriem.",
      en: "Melody, harmony and a musical foundation based on your brief and references.",
    },
    includes: [
      { ru: "Разработка музыкальной идеи", lv: "Muzikālās idejas izstrāde", en: "Developing the musical idea" },
      { ru: "Создание мелодии", lv: "Melodijas radīšana", en: "Writing the melody" },
      { ru: "Демо для согласования", lv: "Demo versija saskaņošanai", en: "A demo for your approval" },
    ],
  }),

  // ——— Arrangement ———
  s({
    id: "arrangement",
    categoryId: "arrangement",
    bookingMode: "project",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Аранжировка песни", lv: "Dziesmas aranžējums", en: "Song arrangement" },
    description: {
      ru: "Полноценная аранжировка в выбранном жанре — поп, эстрада, танцевальная, электронная, баллада, рок и другие.",
      lv: "Pilnvērtīgs aranžējums izvēlētajā žanrā — popmūzika, estrāde, deju mūzika, elektroniskā mūzika, balāde, roks un citi.",
      en: "A complete arrangement in your chosen genre — pop, estrada, dance, electronic, ballad, rock and more.",
    },
    includes: [
      { ru: "Ритм-секция, гармония, инструменты", lv: "Ritma sekcija, harmonija, instrumenti", en: "Rhythm section, harmony, instruments" },
      { ru: "Демо для согласования направления", lv: "Demo versija, lai vienotos par virzienu", en: "A demo to agree on the direction" },
    ],
  }),

  // ——— Lyrics ———
  s({
    id: "lyrics",
    categoryId: "lyrics",
    bookingMode: "project",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Текст песни", lv: "Dziesmas teksts", en: "Song lyrics" },
    description: {
      ru: "Текст с нуля, по вашей идее или на заданную тему, адаптированный под мелодию. Возможна совместная работа.",
      lv: "Jauns teksts pēc jūsu idejas vai par izvēlētu tēmu, pielāgots melodijai. Varam rakstīt arī kopā.",
      en: "Lyrics from scratch, from your idea or on a given theme, fitted to the melody. Co-writing is possible.",
    },
    includes: [
      { ru: "Работа с концепцией и настроением", lv: "Darbs ar koncepciju un noskaņu", en: "Work on concept and mood" },
      { ru: "Адаптация под музыку", lv: "Pielāgošana mūzikai", en: "Adapted to the music" },
      { ru: "Согласованное количество правок", lv: "Saskaņots labojumu skaits", en: "An agreed number of revisions" },
    ],
  }),

  // ——— Full production ———
  s({
    id: "full-production",
    categoryId: "fullProduction",
    popular: true,
    bookingMode: "project",
    price: INDIVIDUAL,
    duration: agreedDuration,
    title: { ru: "Песня под ключ", lv: "Dziesma no idejas līdz gatavam ierakstam", en: "Full song production" },
    description: {
      ru: "Полный цикл производства песни: идея, музыка, текст, аранжировка, запись, сведение и мастеринг.",
      lv: "Pilna dziesmas producēšana: ideja, mūzika, teksts, aranžējums, ieraksts, miksēšana un masterings.",
      en: "The complete production cycle: idea, music, lyrics, arrangement, recording, mixing and mastering.",
    },
    includes: [
      { ru: "Консультация и план проекта", lv: "Konsultācija un projekta plāns", en: "Consultation and project plan" },
      { ru: "Только нужные вам этапы", lv: "Tikai jums vajadzīgie posmi", en: "Only the stages you need" },
      { ru: "Готовый трек для публикации", lv: "Gatava dziesma publicēšanai", en: "A release-ready track" },
    ],
  }),
];

/** Stages of the full-production flow (section 3.7 of the brief). */
export const productionStages: { title: { ru: string; lv: string; en: string } }[] = [
  { title: { ru: "Обсуждение идеи", lv: "Idejas pārrunāšana", en: "Talking through the idea" } },
  { title: { ru: "Музыкальное направление", lv: "Muzikālais virziens", en: "Choosing the musical direction" } },
  { title: { ru: "Подбор репертуара или своя песня", lv: "Repertuāra izvēle vai oriģināldziesma", en: "Existing song or an original" } },
  { title: { ru: "Написание музыки", lv: "Mūzikas komponēšana", en: "Writing the music" } },
  { title: { ru: "Написание текста", lv: "Teksta rakstīšana", en: "Writing the lyrics" } },
  { title: { ru: "Аранжировка", lv: "Aranžējums", en: "Arrangement" } },
  { title: { ru: "Запись вокала", lv: "Vokāla ieraksts", en: "Vocal recording" } },
  { title: { ru: "Обработка вокала", lv: "Vokāla apstrāde", en: "Vocal processing" } },
  { title: { ru: "Сведение", lv: "Miksēšana", en: "Mixing" } },
  { title: { ru: "Мастеринг", lv: "Masterings", en: "Mastering" } },
  { title: { ru: "Передача готового материала", lv: "Gatavā ieraksta nodošana", en: "Delivery of the finished track" } },
];

/** The same flow for the home page: work on the sound is one stage, which makes three even rows of three. */
export const productionSummary: typeof productionStages = [
  ...productionStages.slice(0, 7),
  { title: { ru: "Обработка, сведение и мастеринг", lv: "Apstrāde, miksēšana un masterings", en: "Processing, mixing and mastering" } },
  productionStages[10],
];

/** Genres for arrangements — editable in the admin panel later. */
export const genres: Record<Locale, string[]> = {
  ru: ["Поп", "Эстрада", "Танцевальная", "Электронная", "Баллада", "Рок"],
  lv: ["Popmūzika", "Estrāde", "Deju mūzika", "Elektroniskā mūzika", "Balāde", "Roks"],
  en: ["Pop", "Estrada", "Dance", "Electronic", "Ballad", "Rock"],
};

export function getCategory(id: string) {
  return categories.find((c) => c.id === id);
}

