# EchoRoom — сайт студии звукозаписи (Рига)

Трёхъязычный (RU / LV / EN) сайт студии с гибридным бронированием и админкой.

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · PostgreSQL 16 · Prisma 7 · Playwright.

- План проекта: [`docs/PLAN.md`](docs/PLAN.md)
- Запуск, база данных, тесты: [`docs/SETUP.md`](docs/SETUP.md)
- Тестовый сайт бесплатно и без карты: Vercel + Neon — [`docs/DEPLOY-VERCEL.md`](docs/DEPLOY-VERCEL.md); Render (просит карту) — [`docs/DEPLOY-RENDER.md`](docs/DEPLOY-RENDER.md)
- Развёртывание (Docker, бэкапы, cron): [`docs/DEPLOY.md`](docs/DEPLOY.md)
- Инструкция для владельца: [`docs/ADMIN_GUIDE.md`](docs/ADMIN_GUIDE.md)
- Дизайн-концепция (Contemporary Music Editorial): [`docs/design-concept/`](docs/design-concept/)

## Быстрый старт

```bash
cp .env.example .env      # DATABASE_URL, APP_SECRET
npm install
npm run db:migrate && npm run db:seed
npm run admin:create -- owner@example.com "Имя" OWNER
npm run dev               # http://localhost:3000, админка: /admin
```

## Проверки

```bash
npm run typecheck && npm run lint
npm test                  # unit
npm run test:integration  # реальная БД: параллельные брони, статусы, антиспам
npm run e2e               # Playwright: все страницы × 3 языка × desktop/tablet/mobile, заявки, админка, плеер
```

## Где что лежит

| Путь | Назначение |
|---|---|
| `src/app/[lang]/` | публичный сайт (локализованные адреса через `src/proxy.ts`) |
| `src/app/admin/` | админка: заявки, услуги и цены, расписание, портфолио, настройки |
| `src/app/api/` | свободное время, создание заявки, загрузка файлов, повтор уведомлений |
| `src/lib/server/` | БД, бронирование, авторизация, уведомления (outbox), хранилище файлов |
| `src/domain/` | чистая логика: расчёт свободных слотов (Europe/Riga), схемы валидации |
| `src/messages/` | тексты интерфейса на трёх языках |
| `prisma/` | схема, миграции (включая ограничение против двойных броней), сид |
| `tests/` | unit, integration, e2e (Playwright) |

## Принципы

- Заявки никогда не подтверждаются автоматически; двойная бронь исключена на уровне PostgreSQL.
- Никаких выдуманных данных: контакты, отзывы, портфолио и оборудование заполняет владелец, пустое на сайте скрыто.
  Цены из брифа помечены как предварительные до подтверждения.
- Секреты только в переменных окружения на сервере; шрифты подключены локально, аналитика — только после согласия.
- Юридические тексты — черновики, требуют проверки юристом. Латышские тексты требуют проверки носителем языка.
