# EchoRoom — локальный запуск и тесты

## Требования
Node.js 22, PostgreSQL 16 (расширение `btree_gist` входит в стандартную поставку).

## Первый запуск
```bash
cp .env.example .env            # заполнить DATABASE_URL и APP_SECRET
npm install                     # также генерирует Prisma Client
npm run db:migrate              # создаёт таблицы и ограничение против двойных броней
npm run db:seed                 # технические настройки расписания (не реальные часы студии)
npm run admin:create -- owner@example.com "Имя" OWNER   # пароль спросит интерактивно
npm run dev
```
Админка: `/admin`. Заявки никогда не подтверждаются автоматически.

## Развёртывание и инструкция для владельца
См. [`DEPLOY.md`](DEPLOY.md) и [`ADMIN_GUIDE.md`](ADMIN_GUIDE.md).

## Уведомления
Без SMTP/Telegram заявки сохраняются, а сообщения видны в «Админка → Уведомления» со статусом «Канал не подключён».
Неотправленные сообщения повторяются: `POST /api/cron/outbox` с заголовком `Authorization: Bearer $CRON_SECRET` (раз в 5 минут).

## Проверки
| Команда | Что проверяет |
|---|---|
| `npm run typecheck`, `npm run lint` | типы и правила кода |
| `npm test` | unit: расчёт слотов, часовые пояса, DST |
| `npm run test:integration` | реальная БД: 20 одновременных заявок → одна бронь, удержание слота, переходы статусов, антиспам |
| `npm run e2e` | production-сборка в браузере (Playwright): все страницы × 3 языка × desktop/tablet/mobile, навигация, cookie, мастер заявки с реальной отправкой, письма через локальный SMTP-приёмник, админка, доступность (axe) |

Все эти проверки GitHub запускает сам при каждом push в `main` и в pull request (вкладка **Actions**, файл `.github/workflows/ci.yml`).

Скриншоты e2e: `test-results/screenshots/<desktop|tablet|mobile>/`, отчёт: `npm run e2e:report`.
e2e создаёт только данные с адресами `@example.com` и удаляет их перед следующим прогоном.
