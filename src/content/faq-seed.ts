/**
 * Initial FAQ texts. FAQ lives in the database and is edited in Admin → FAQ;
 * this list is only used by prisma/seed.ts when the FAQ table is empty.
 */
import type { L } from "./types";

export const seedFaq: { question: L; answer: L }[] = [
  {
    "question": {
      "ru": "Нужен ли опыт пения, чтобы записаться?",
      "lv": "Vai ierakstam vajadzīga dziedāšanas pieredze?",
      "en": "Do I need singing experience to record?"
    },
    "answer": {
      "ru": "Нет. Мы работаем и с начинающими исполнителями: подскажем, как подготовиться, как держаться у микрофона, и не будем торопить.",
      "lv": "Nē. Mēs strādājam arī ar iesācējiem: ieteiksim, kā sagatavoties un kā brīvāk justies pie mikrofona, un nesteidzināsim.",
      "en": "No. We work with beginners too: we'll help you prepare, get comfortable at the mic, and never rush you."
    }
  },
  {
    "question": {
      "ru": "Можно прийти без минусовки?",
      "lv": "Vai var nākt bez fonogrammas?",
      "en": "Can I come without a backing track?"
    },
    "answer": {
      "ru": "Да. Мы поможем выбрать песню и найти подходящий минус, а при необходимости создадим аранжировку или оригинальную музыку.",
      "lv": "Jā. Palīdzēsim izvēlēties dziesmu un atrast piemērotu fonogrammu, un vajadzības gadījumā izveidosim aranžējumu vai oriģinālu mūziku.",
      "en": "Yes. We'll help you choose a song and find a suitable backing track, or create an arrangement or original music if needed."
    }
  },
  {
    "question": {
      "ru": "Можно прислать уже записанный вокал на сведение?",
      "lv": "Vai var atsūtīt jau ierakstītu vokālu miksēšanai?",
      "en": "Can I send vocals I've already recorded for mixing?"
    },
    "answer": {
      "ru": "Да. Для обработки, сведения и мастеринга календарь не нужен — оформите заказ на странице бронирования и пришлите ссылку на файлы.",
      "lv": "Jā. Apstrādei, miksēšanai un masteringam laiks nav jārezervē — aizpildiet pieteikumu vietnē un pievienojiet saiti uz failiem.",
      "en": "Yes. Processing, mixing and mastering don't need a calendar slot — place an order on the booking page and send a link to your files."
    }
  },
  {
    "question": {
      "ru": "Сколько стоит запись?",
      "lv": "Cik maksā ieraksts?",
      "en": "How much does recording cost?"
    },
    "answer": {
      "ru": "Стартовые цены указаны на странице «Цены». Итоговая стоимость зависит от объёма работы и согласовывается до начала.",
      "lv": "Sākuma cenas ir norādītas lapā „Cenas”. Gala cena ir atkarīga no darba apjoma, un par to vienojamies pirms darba sākuma.",
      "en": "Starting prices are listed on the Pricing page. The final price depends on the scope and is agreed before we start."
    }
  },
  {
    "question": {
      "ru": "Бронь подтверждается сразу?",
      "lv": "Vai rezervācija tiek apstiprināta uzreiz?",
      "en": "Is my booking confirmed immediately?"
    },
    "answer": {
      "ru": "Нет, мы подтверждаем каждую заявку лично. После подтверждения вы получите письмо с датой, временем и деталями.",
      "lv": "Nē, katru pieteikumu apstiprinām personīgi. Pēc apstiprināšanas saņemsiet e-pastu ar datumu, laiku un detaļām.",
      "en": "No, we confirm every request personally. Once confirmed, you'll receive an email with the date, time and details."
    }
  },
  {
    "question": {
      "ru": "Могу ли я опубликовать запись кавера?",
      "lv": "Vai drīkstu publicēt kaverversijas ierakstu?",
      "en": "Can I publish my cover recording?"
    },
    "answer": {
      "ru": "Запись кавера для себя или в подарок — без проблем. Для публикации или коммерческого использования нужны разрешения правообладателей, этот вопрос решается отдельно.",
      "lv": "Dziesmu sev vai dāvanai varat ierakstīt bez problēmām. Lai ierakstu publicētu vai izmantotu komerciāli, vajadzīgas tiesību īpašnieku atļaujas, un par tām jāvienojas atsevišķi.",
      "en": "Recording a cover for yourself or as a gift is fine. Publishing or commercial use requires permission from the rights holders, which is arranged separately."
    }
  },
  {
    "question": {
      "ru": "Что взять с собой на запись?",
      "lv": "Ko paņemt līdzi uz ierakstu?",
      "en": "What should I bring to the session?"
    },
    "answer": {
      "ru": "Минус (если он у вас есть), текст песни и воду. Перед записью лучше выспаться и не перегружать голос.",
      "lv": "Fonogrammu (ja jums tāda ir), dziesmas tekstu un ūdeni. Pirms ieraksta labi izgulieties un nepārslogojiet balsi.",
      "en": "Your backing track (if you have one), the lyrics and some water. Get a good night's sleep and try not to strain your voice beforehand."
    }
  }
];
