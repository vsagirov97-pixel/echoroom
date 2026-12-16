# EchoRoom — план проекта (Этап 1: анализ и проектирование)

> Статус: **на согласовании**. Код не пишется до утверждения.
> Дата: 16.12.2026

## 0. Анализ исходной ситуации

- Рабочая папка пуста, существующего проекта и git-репозитория нет → проект создаётся с нуля.
- В окружении есть Node.js 22, npm 10, PostgreSQL 16, Docker — достаточно для разработки и тестов.
- Окружение временное: для сохранности кода нужен GitHub-репозиторий (см. вопросы в конце).
- Реальных данных студии нет: контакты, адрес, оборудование, фото, отзывы, финальные цены — всё оформляется как **незаполненные настройки** в админке, без выдуманных значений.

---

## 1. Архитектура

Один монолит на Next.js (App Router): публичный сайт, админка и серверная логика в одном приложении. Отдельный бэкенд-сервис не нужен — это упрощает поддержку и деплой.

```
┌─────────────────────────── Next.js (App Router, TypeScript) ───────────────────────────┐
│  /[locale]/...  публичный сайт (RSC, SSG/ISR)     /admin/...  админка (защищено)       │
│  Server Actions + Route Handlers (/api/...)                                            │
│  ├─ domain/      бизнес-логика: booking, availability, pricing, notifications          │
│  ├─ lib/         auth, db (Prisma), storage, mail, telegram, gcal, rate-limit, i18n    │
│  └─ jobs/        фоновые задачи (cron-роут): синк Google Calendar, очистка данных      │
└───────────────┬───────────────────────┬────────────────────┬───────────────────────────┘
                │                       │                    │
          PostgreSQL (Prisma)   S3-совместимое хранилище   Внешние API (опционально):
          + exclusion-constraint (аудио, изображения)      Email, Google Calendar,
            против двойных броней                          Telegram Bot, Turnstile, GA4
```

Принципы:
- **Каждая интеграция опциональна.** Не настроен email/Telegram/Google — заявка всё равно сохраняется в БД и видна в админке; админка показывает, что интеграция не подключена.
- Секреты только в переменных окружения на сервере; токены Google хранятся в БД в зашифрованном виде (AES-256-GCM, ключ в env).
- Весь пользовательский ввод проходит через Zod-схемы (общие для клиента и сервера).
- Слой `domain/` не зависит от Next.js → покрывается юнит-тестами.

### Структура репозитория

```
echoroom/
├─ prisma/            schema.prisma, migrations/ (вкл. raw SQL для constraint), seed.ts
├─ messages/          ru.json, lv.json, en.json  — все строки интерфейса
├─ src/
│  ├─ app/
│  │  ├─ [locale]/    (site) страницы сайта
│  │  ├─ admin/       админка
│  │  ├─ api/         webhooks, cron, загрузки, oauth callback
│  │  ├─ sitemap.ts, robots.ts
│  ├─ components/     ui/ (дизайн-система), site/, admin/, audio/, booking/
│  ├─ domain/         booking, availability, pricing, content
│  ├─ lib/            auth, db, storage, mail, telegram, gcal, crypto, ratelimit, analytics
│  └─ config/         site.config.ts (название проекта, локали, валюта по умолчанию)
├─ tests/             unit (Vitest), e2e (Playwright)
├─ docs/              PLAN.md, SETUP.md, ADMIN_GUIDE.md, DEPLOY.md
└─ docker-compose.yml (Postgres + MinIO для локальной разработки)
```

Название «EchoRoom» задаётся в `SiteSettings` (БД, редактируется в админке) с fallback из `site.config.ts` — нигде не захардкожено в компонентах.

---

## 2. Структура страниц

URL: `/{ru|lv|en}/...` со слагами, переведёнными на язык страницы (ЧПУ). Пример:
`/ru/uslugi/zapis-vokala` · `/lv/pakalpojumi/vokala-ierakstisana` · `/en/services/vocal-recording`.

| Страница | URL (ru) | Содержание |
|---|---|---|
| Главная | `/ru` | 12 секций по ТЗ: Hero → преимущества → популярные услуги → «Создадим песню с нуля» → запись вокала → примеры работ (плеер) → цены (кратко) → этапы работы → отзывы → FAQ → контакты → финальный CTA |
| Услуги | `/ru/uslugi` | Каталог с фильтром по 7 категориям (вокал, обработка/сведение, подбор репертуара, музыка, аранжировки, тексты, песня под ключ) |
| Услуга | `/ru/uslugi/[slug]` | Описание, что входит, длительность, цена, ДО/ПОСЛЕ (если есть), связанные работы, CTA соответствующего типа |
| Песня под ключ | `/ru/pesnya-pod-klyuch` | Отдельный лендинг: 11 этапов, «не все этапы обязательны», кнопка «Обсудить проект» |
| Цены | `/ru/ceny` | Прайс по категориям, «от», «за час/за проект», «индивидуально», пакеты, заметная оговорка об итоговой стоимости |
| Портфолио | `/ru/portfolio` | Фильтр по категориям, карточки с обложками, плеер, сравнение ДО/ПОСЛЕ |
| О студии | `/ru/o-studii` | Подход, процесс, галерея (студия/комната/рабочее место/оборудование), список оборудования — заполняет владелец |
| Бронирование | `/ru/bronirovanie` | Мастер заявки (см. §5); принимает `?service=slug` |
| Контакты | `/ru/kontakty` | Адрес, карта, телефон, email, Telegram, WhatsApp, Instagram, часы работы |
| Правовые | `/ru/privacy`, `/ru/cookies` | Шаблоны с пометкой «требует юридической проверки» |
| Удаление данных | `/ru/privacy/zapros` | Форма запроса на доступ/удаление персональных данных |
| 404 / ошибка | — | Локализованные |

Пустые блоки (нет отзывов, работ, фото) **не отображаются на сайте**; в админке они помечены как «требует заполнения». Никаких «примерных» отзывов на публичных страницах.

Мобильная версия проектируется отдельно: нижняя закреплённая панель CTA («Записаться» / мессенджер), полноэкранное меню, горизонтальные скролл-ленты карточек, календарь в виде ленты дней + список слотов (вместо сетки месяца), пошаговая форма по одному шагу на экран, мини-плеер, закреплённый внизу.

---

## 3. Дизайн-система «Dark Premium Studio»

### Цвета (токены CSS-переменных, Tailwind v4 `@theme`)
| Токен | Значение | Назначение |
|---|---|---|
| `bg-base` | `#0A0A0C` | основной фон |
| `bg-elevated` | `#121216` | карточки, секции |
| `bg-surface` | `#1A1A20` | поля ввода, плеер |
| `border` | `#26262E` | разделители |
| `text-primary` | `#F5F5F7` | основной текст |
| `text-secondary` | `#A1A1AA` | вторичный текст (контраст ≥ 4.5:1 на фоне) |
| `accent-violet` | `#8B5CF6` | основной акцент, CTA |
| `accent-blue` | `#3B82F6` | вторичный акцент, ссылки, активные состояния |
| `gradient-accent` | `violet → blue`, 135° | кнопки CTA, волна плеера, тонкие подсветки |
| `success / warning / danger` | приглушённые | статусы в админке |

Яркие эффекты дозированно: один мягкий «glow» за Hero и за активным плеером, без неона по всей странице.

### Типографика
- Заголовки: **Unbounded** или **Manrope** (обе поддерживают кириллицу и латышские диакритики ā, č, ē, ģ, ī, ķ, ļ, ņ, š, ū, ž) — финальный выбор покажу в макете.
- Текст: **Inter**.
- Шрифты подключаются через `next/font` (self-host, без запросов к Google с клиента → GDPR).
- Шкала: 12 / 14 / 16 / 18 / 24 / 32 / 48 / 64 px (fluid `clamp` для заголовков).

### Сетка и отступы
Контейнер 1280px, 12 колонок; шаг отступов 4px; радиусы 8 / 12 / 20px; брейкпоинты 640 / 768 / 1024 / 1280.

### Компоненты
Button (primary-gradient / secondary / ghost), Card услуги, PriceTag (фикс/от/час/индивидуально), Badge, Tabs/фильтры, Accordion (FAQ), Input/Select/Textarea/Radio-cards, Stepper, Calendar/SlotPicker, AudioPlayer, ABCompare, Modal/Sheet, Toast, CookieBanner, LanguageSwitcher, EmptyState, Skeleton.

### Анимации
Только CSS/`motion` с малым весом: появление секций (fade+translate 12px), hover карточек, плавные переходы шагов формы. `prefers-reduced-motion` отключает всё, кроме смены состояний.

### Иконки
`lucide-react` (tree-shaking, минималистичные).

### Фото
Реальных фото студии нет. Варианты для Hero до появления фото: (а) абстрактный тёмный фон с градиентом и анимированной звуковой волной; (б) лицензированное стоковое фото с явной заменой позже. **Рекомендую (а)** — не создаёт ложного впечатления о помещении. Владелец загружает фото в админке.

---

## 4. Структура базы данных (Prisma / PostgreSQL)

Переводимый контент хранится в полях `Json` вида `{ "ru": "...", "lv": "...", "en": "..." }` (тип `LocalizedText`). Это проще отдельных таблиц переводов и позволяет добавить язык без миграции.

```prisma
// ——— Доступ ———
model User {            // администраторы
  id, email (unique), name, passwordHash (argon2id),
  role  Role  // OWNER | ADMIN | EDITOR
  totpSecret? (2FA, опционально), lastLoginAt, createdAt
}
model AuthSession { id, userId, tokenHash, expiresAt, ip, userAgent }
model LoginAttempt { id, email, ip, success, createdAt }   // блокировка перебора

// ——— Каталог ———
model ServiceCategory { id, slug, title: Json, description: Json, sortOrder, isActive }
model Service {
  id, categoryId, slug: Json (по языкам), title: Json, shortDescription: Json,
  description: Json (rich text), includes: Json (список по языкам),
  durationText: Json?, durationMinutes Int?,
  priceType   PriceType   // FIXED | FROM | INDIVIDUAL
  priceUnit   PriceUnit?  // HOUR | PROJECT | TRACK
  priceAmount Int?        // в центах; null для INDIVIDUAL
  bookingMode BookingMode // CALENDAR | ORDER_FORM | PROJECT_FORM
  formSchemaKey String    // какой набор динамических полей показывать
  images: Media[], beforeAfterItemId?, isPopular, sortOrder, isActive,
  seoTitle: Json?, seoDescription: Json?
}
model Package { id, slug, title: Json, description: Json, items: Json,
                priceType, priceAmount?, priceUnit?, services: Service[], isActive, sortOrder }
model Genre        { id, name: Json, sortOrder, isActive }     // жанры аранжировок
model LyricLanguage{ id, code, name: Json, isActive }          // языки текстов

// ——— Портфолио ———
model PortfolioItem {
  id, title, artist?, category PortfolioCategory, // VOCAL | MIXING | PROCESSING | ARRANGEMENT | FULL_CYCLE | MUSIC
  description: Json?, coverId?, audioId (основная версия),
  compareAudioId? (версия «ДО»), compareLabel: Json?,
  rightsConfirmed Boolean  // владелец подтверждает право публикации
  isPublished, sortOrder, createdAt
}
model Media { id, kind (IMAGE|AUDIO), storageKey, mimeType, sizeBytes,
              durationSec?, width?, height?, alt: Json?, visibility (PUBLIC|PRIVATE), checksum, createdAt }

// ——— Контент ———
model SiteSettings {  // singleton
  siteName, logoId?, defaultLocale, enabledLocales[], currency,
  phone?, email?, telegram?, whatsapp?, instagram?, address: Json?, geo (lat,lng)?,
  openingHours: Json?, seoDefaults: Json, ownerNotifyEmail?, legalEntity: Json?
}
model PageBlock { id, page, key, data: Json, isVisible, sortOrder }  // тексты/заголовки секций
model FaqItem   { id, question: Json, answer: Json, page?, sortOrder, isPublished }
model Testimonial { id, authorName, text: Json|String, locale, sourceNote,
                    consentConfirmed Boolean, isPublished, createdAt } // публикуется только с consentConfirmed
model Equipment { id, group, name, description: Json?, sortOrder }    // заполняет владелец

// ——— Расписание ———
model ScheduleSettings { // singleton
  timezone = "Europe/Riga", weeklyHours: Json  // {mon:[{start:"10:00",end:"20:00"}], ...}
  slotStepMinutes, defaultSessionMinutes, allowedDurations Int[],
  bufferMinutes, minNoticeHours, maxAdvanceDays,
  pendingHoldHours   // сколько держать слот за неподтверждённой заявкой
}
model BlockedPeriod { id, startsAt, endsAt, reason (внутр.), source (MANUAL|GOOGLE), externalId? }

// ——— Заявки ———
model Booking {
  id, publicRef (EC-2026-0001), type (SESSION|ORDER|PROJECT),
  serviceId?, answers: Json (ответы динамических полей, валидируются по formSchemaKey),
  startsAt?, endsAt?, (для SESSION) 
  status BookingStatus // NEW | IN_REVIEW | CONFIRMED | REJECTED | CANCELLED | COMPLETED
  holdExpiresAt?,
  name, phone?, email, preferredContact (PHONE|EMAIL|TELEGRAM|WHATSAPP), comment?,
  locale, consentAt, consentVersion, ip(hash), 
  internalNotes, gcalEventId?, createdAt, updatedAt, anonymizedAt?
}
model BookingStatusChange { id, bookingId, from, to, byUserId?, note?, notifiedClient Boolean, createdAt }
model AdminNotification { id, type, bookingId?, readAt?, createdAt }

// ——— Интеграции и служебное ———
model Integration { id, kind (GOOGLE_CALENDAR|TELEGRAM|EMAIL), isEnabled,
                    config: Json, encryptedSecret? (AES-GCM), lastSyncAt?, lastError? }
model OutboxMessage { id, channel (EMAIL|TELEGRAM), payload, status, attempts, nextAttemptAt, error? }
model RateLimitBucket { key, count, windowStart }
model DataRequest { id, email, kind (ACCESS|DELETE), status, verifiedAt?, completedAt?, createdAt }
model AuditLog { id, userId?, action, entity, entityId, diff: Json?, createdAt }
```

### Защита от двойного бронирования — на уровне БД
Помимо проверки в коде, ставится ограничение PostgreSQL, которое физически не даст записать пересекающиеся интервалы даже при одновременных запросах:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD COLUMN "slot" tstzrange
  GENERATED ALWAYS AS (tstzrange("startsAt", "endsAt" + ("bufferMin" * interval '1 minute'), '[)')) STORED;
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist ("slot" WITH &&)
  WHERE ("status" IN ('NEW','IN_REVIEW','CONFIRMED') AND "startsAt" IS NOT NULL);
```
(буфер фиксируется в заявке на момент создания). Блокировки (`BlockedPeriod`) и занятость из Google Calendar проверяются в транзакции перед вставкой. Ошибка constraint превращается в понятное сообщение «Это время только что заняли, выберите другое».

Outbox-таблица: уведомления пишутся в той же транзакции, что и заявка, а отправляются отдельно с повторами → сбой почты не теряет заявку и не ломает отправку формы.

---

## 5. Логика бронирования

### Три сценария по `bookingMode` услуги
| Режим | Услуги | Шаги |
|---|---|---|
| `CALENDAR` | Запись вокала, каверов, дуэтов, бэк-вокала, поздравительных песен | Услуга → Задача → **Дата/время** → Контакты → Отправка |
| `ORDER_FORM` | Обработка, сведение, мастеринг, коррекции | Услуга → Задача (кол-во треков, формат, сроки, ссылка на файлы) → Контакты → Отправка |
| `PROJECT_FORM` | Музыка, тексты, аранжировки, подбор репертуара, песня под ключ | Услуга → Подробное описание (идея, жанр, настроение, язык, референсы, нужные этапы, желаемый срок, ориентир бюджета) → Контакты → Отправка → консультация |

Динамические поля задаются схемами в коде (`formSchemaKey`), напр. для записи вокала: «Есть ли готовый минус?» → если «нет» — показываются «Нужна аранжировка?» / «Нужен подбор репертуара?»; «Нужна обработка после записи?». Одна Zod-схема на клиенте и сервере.

### Расчёт свободных слотов (`domain/availability`)
1. Берутся рабочие часы дня в `Europe/Riga` (корректно с переходом на летнее/зимнее время — вычисления через `date-fns-tz`/`Temporal`-полифил, хранение в UTC).
2. Нарезка с шагом `slotStepMinutes` под выбранную длительность.
3. Исключаются: прошедшее время + `minNoticeHours`; даты дальше `maxAdvanceDays`; выходные; `BlockedPeriod`; занятые интервалы Google Calendar (free/busy, только время, без деталей событий); активные заявки (`NEW`/`IN_REVIEW` с неистёкшим hold, `CONFIRMED`) с буфером.
4. Клиенту отдаются только свободные слоты — никаких сведений о чужих бронях.

### Жизненный цикл заявки
```
NEW ──(владелец открыл/взял)──► IN_REVIEW ──► CONFIRMED ──► COMPLETED
  │                                │              │
  └──────────► REJECTED ◄──────────┘              └──► CANCELLED
```
- Заявка **никогда не подтверждается автоматически**.
- Неподтверждённая заявка удерживает слот `pendingHoldHours` (по умолчанию 24 ч), затем слот освобождается в календаре, а заявка подсвечивается в админке как просроченная (статус не меняется сам).
- Владелец может изменить дату/время при подтверждении (тоже проверяется на пересечения).
- Каждая смена статуса пишется в `BookingStatusChange`; при CONFIRMED / REJECTED / CANCELLED / переносе — письмо клиенту на его языке (галочка «уведомить клиента», по умолчанию включена).

### Уведомления
| Событие | Владелец | Клиент |
|---|---|---|
| Новая заявка | Email + уведомление в админке + Telegram (если подключён) | Email «Заявка получена» + экран подтверждения с номером |
| Подтверждена | — | Email: услуга, дата/время (Europe/Riga), адрес, .ics-вложение |
| Отклонена / отменена / перенесена | — | Email с комментарием владельца (опционально) |

Провайдер почты — через абстракцию (`lib/mail`): SMTP (nodemailer) или Resend/Postmark. Шаблоны писем в 3 языках.

### Google Calendar
- OAuth 2.0 на сервере (authorization code + refresh token, scope `calendar.freebusy` + `calendar.events` для своего календаря); токен шифруется в БД.
- Чтение: `freebusy.query` — только интервалы «занято», детали личных событий не запрашиваются и не сохраняются.
- Запись: подтверждённая бронь создаёт событие в выбранном календаре студии (без персональных данных клиента в описании, только номер заявки и услуга — настраивается).
- Кэш занятости обновляется по cron (каждые 5–10 мин) и перепроверяется в момент отправки заявки.
- Если не подключено — работает только внутренний календарь, в админке баннер «Google Calendar не подключён».

### Антиспам
Honeypot-поле + минимальное время заполнения + rate limit по IP/email (Postgres-бакеты) + **Cloudflare Turnstile** (без cookies отслеживания, дружелюбнее к GDPR, чем reCAPTCHA). Ключ Turnstile опционален в dev.

---

## 6. Административная панель (`/admin`)

Вход: email + пароль (argon2id), сессия в httpOnly secure cookie, CSRF-защита Server Actions, блокировка после N неудачных попыток, опциональная 2FA (TOTP). Роли: **OWNER** (всё, включая пользователей и интеграции), **ADMIN** (заявки, контент, цены), **EDITOR** (только контент и портфолио). Все изменения — в AuditLog.

| Раздел | Функции |
|---|---|
| **Dashboard** | Новые заявки, ожидают подтверждения, ближайшие сессии (7 дней), завершённые за месяц, график заявок по неделям/услугам, статус интеграций, чек-лист незаполненных данных |
| **Заявки** | Таблица + вид «календарь»; фильтры: статус, услуга, период, тип; карточка заявки: ответы, контакты (кнопки «позвонить/написать в Telegram/WhatsApp»), история статусов, внутренние комментарии; действия: взять в работу, подтвердить (с переносом времени), отклонить, отменить, завершить; ручное создание брони (напр. по телефону) |
| **Услуги** | CRUD категорий и услуг, переводы в вкладках RU/LV/EN, тип цены, режим бронирования, что входит, фото, сортировка drag&drop, активность |
| **Цены и пакеты** | Сводная таблица цен для быстрого редактирования, пакеты, текст оговорки |
| **Портфолио** | Загрузка аудио (MP3/WAV/FLAC → проверка, лимит размера) и обложек, версия «ДО» для сравнения, категория, порядок, публикация, подтверждение прав |
| **Контент** | Блоки главной и страниц, FAQ, отзывы (с отметкой согласия автора), «О студии», оборудование, галереи |
| **Расписание** | Рабочие часы по дням, выходные, длительности сессий, буфер, мин. срок записи, горизонт, удержание слота, блокировка дат/интервалов |
| **Интеграции** | Google Calendar (подключить/отключить, выбор календаря, тест), Telegram (токен бота, chat id, тест), Email (тестовое письмо) |
| **Настройки сайта** | Название, логотип, контакты, соцсети, часы работы, адрес и координаты карты, языки и язык по умолчанию, валюта, SEO по умолчанию, аналитика |
| **GDPR** | Запросы на доступ/удаление, анонимизация заявки, экспорт данных клиента, сроки хранения |
| **Пользователи** | Только OWNER: приглашение админов, роли |

Интерфейс админки — на русском (с возможностью позже добавить другие языки).

---

## 7. Технологический стек

| Слой | Выбор | Почему |
|---|---|---|
| Фреймворк | **Next.js 15 (App Router) + React 19 + TypeScript (strict)** | SSR/SSG для SEO, Server Actions, один деплой |
| Стили | **Tailwind CSS v4** + собственные компоненты (на Radix-примитивах для доступности: Dialog, Select, Tabs, Accordion) | Без тяжёлых UI-китов |
| i18n | **next-intl** | Локализованные роуты и слаги, ICU-сообщения, централизованные JSON |
| БД | **PostgreSQL 16 + Prisma** | По ТЗ; raw SQL-миграция для exclusion constraint |
| Валидация | **Zod** + react-hook-form | Общие схемы клиент/сервер |
| Авторизация | Собственная сессия на `@node-rs/argon2` + `oslo`-подобные утилиты (или Auth.js Credentials) | Только админы, без внешних провайдеров — проще и прозрачнее |
| Файлы | **S3-совместимое хранилище** (Cloudflare R2 / AWS S3 / Hetzner; MinIO локально), presigned upload, проверка MIME по сигнатуре (`file-type`), лимиты | Аудио не через сервер Next.js |
| Аудио | Нативный `<audio>` + свой плеер; пики волны генерируются при загрузке (`audiowaveform`/ffmpeg) | Без тяжёлых библиотек; один глобальный стор — играет только один трек |
| Изображения | `next/image` + `sharp` (AVIF/WebP, адаптивные размеры) | Core Web Vitals |
| Почта | nodemailer (SMTP) или Resend — через адаптер | Владелец выбирает провайдера |
| Календарь | `googleapis` (Calendar v3) | Официальный SDK |
| Telegram | Bot API через `fetch` | Без зависимостей |
| Антиспам | Cloudflare Turnstile + honeypot + rate limit | |
| Карта | OpenStreetMap (Leaflet) — загружается без cookies; или Google Maps только после согласия | GDPR |
| Аналитика | **GA4 с Consent Mode v2** (по ТЗ) или Plausible (cookieless) — на выбор | События из §14 ТЗ |
| Тесты | Vitest (domain-логика), Playwright (e2e, мобильные вьюпорты), axe-core (доступность), Lighthouse CI | |
| Деплой | Docker-образ (VPS, напр. Hetzner в ЕС) **или** Vercel + Neon (EU) | См. вопросы |

Зависимостей — минимум; каждая добавляется с обоснованием.

---

## 8. SEO, GDPR, производительность (сквозные требования)

- **SEO:** `generateMetadata` на каждой странице и языке; `hreflang` + `x-default`; canonical; Open Graph/Twitter-картинки (генерация через `next/og`); `sitemap.xml` со всеми языками; `robots.txt` (закрыт `/admin`, `/api`); Schema.org `RecordingStudio`/`LocalBusiness` (поля заполняются только из настроек — пустые не выводятся), `Service`, `FAQPage`, `MusicRecording` в портфолио, `BreadcrumbList`. Тексты услуг пишутся под запросы из ТЗ естественно, без скрытых ключевых слов.
- **GDPR:** баннер согласия с категориями (необходимые / аналитика / маркетинг), ничего необязательного до согласия; чекбокс согласия в формах с версией политики; сроки хранения (предложение: заявки — 24 мес. после завершения, отклонённые — 6 мес., затем автоанонимизация cron-ом; настраивается); запрос на удаление с подтверждением по email; шаблоны политик с пометкой о необходимости юридической проверки.
- **Безопасность:** CSP с nonce, HSTS, security-заголовки; Prisma (параметризованные запросы); экранирование и санитайз rich text (`sanitize-html`); проверка ролей в каждом Server Action; приватные файлы только через короткоживущие подписанные URL; лимиты размеров (аудио ≤ 100 МБ, изображения ≤ 10 МБ — настраивается); резервные копии БД (`pg_dump` по расписанию в отдельный бакет + инструкция восстановления).
- **Производительность:** статическая генерация публичных страниц с ревалидацией при изменении в админке; lazy-load плееров и карты; `preload="none"` для аудио; шрифты self-host с `display: swap`; цель — Lighthouse ≥ 90 на мобильных, LCP < 2.5 с.
- **Доступность:** WCAG 2.1 AA: клавиатурная навигация (включая календарь и плеер), видимый фокус, aria-метки, контраст, `lang` атрибут по языку.

---

## 9. Аудиоплеер

- Глобальный `AudioProvider`: в каждый момент играет максимум один трек; запуск другого ставит текущий на паузу.
- Карточка трека: обложка, название, исполнитель, категория, play/pause, прогресс с перемоткой (мышь, тач, клавиши ←/→), время, громкость (desktop), волна из предрассчитанных пиков.
- **Сравнение ДО/ПОСЛЕ:** две версии синхронизированы по позиции; переключатель A/B меняет источник без сброса времени и без щелчка (короткий кроссфейд через Web Audio GainNode). Клавиша `B` для переключения.
- Мобильный мини-плеер внизу экрана при прокрутке.
- Аналитика: событие `portfolio_play` (с учётом согласия).

---

## 10. План разработки по этапам

| Этап | Содержание | Результат для проверки |
|---|---|---|
| **1. Проектирование** | Этот документ | Согласованный план ← *мы здесь* |
| **2. UI/UX** | Дизайн-токены, библиотека компонентов, кликабельные макеты всех страниц сайта и админки (desktop + mobile) прямо в коде на моковых, но честных данных-заглушках | Ссылка на превью, скриншоты desktop/mobile |
| **3. Frontend** | Каркас Next.js, i18n (3 языка), все публичные страницы, аудиоплеер, мастер бронирования (UI), cookie-баннер, SEO-метаданные | Работающий сайт на тестовых данных |
| **4. Backend** | Prisma-схема и миграции, seed (структура услуг без выдуманных цен — только указанные в ТЗ «от» значения, помеченные как черновик), авторизация, админка целиком, бронирование с constraint, загрузка файлов, outbox-уведомления (email/Telegram), Google Calendar, GDPR-механизмы, аналитика | Полный цикл: заявка → уведомление → подтверждение → письмо клиенту |
| **5. Тестирование** | Unit (доступность слотов, DST, статусы), интеграционные (параллельные брони → constraint), e2e Playwright на 3 языках и мобильных вьюпортах, axe, Lighthouse, проверка загрузки файлов, rate limit, ролей | Отчёт с результатами тестов |
| **6. Запуск** | `SETUP.md`, `.env.example`, `ADMIN_GUIDE.md`, `DEPLOY.md` (домен, HTTPS, бэкапы, восстановление), Dockerfile/docker-compose | Готовый к деплою проект |

После каждого этапа — отчёт: что сделано, файлы, что работает, тесты, открытые вопросы. Переход к следующему этапу — только без критических ошибок.

---

## 11. Что нужно от владельца (можно позже — всё будет в админке как заглушки)

Контакты и адрес, часы работы, координаты на карте; фото студии; список оборудования; аудио для портфолио (с подтверждением прав); реальные отзывы с согласием авторов; подтверждение цен; реквизиты для политики конфиденциальности (юрлицо, контакт ответственного за данные); домен; email для уведомлений; при желании — Telegram-бот и Google-аккаунт календаря.
