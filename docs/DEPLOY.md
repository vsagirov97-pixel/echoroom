# EchoRoom — развёртывание

Сайт — одно приложение Next.js и база PostgreSQL 16. Подойдёт любой VPS в ЕС (например, Hetzner) с Docker.

## 1. Сервер и домен
1. VPS с Docker и Docker Compose, DNS-запись домена на IP сервера.
2. Обратный прокси с HTTPS перед портом 3000 — проще всего Caddy:
   ```
   echoroom.lv {
     reverse_proxy 127.0.0.1:3000
   }
   ```
   Caddy сам получает и продлевает сертификат Let's Encrypt.

## 2. Настройки
```bash
git clone https://github.com/vsagirov97-pixel/echoroom.git && cd echoroom
cp .env.example .env
```
Заполните в `.env` минимум: `POSTGRES_PASSWORD`, `APP_SECRET`, `CRON_SECRET`, `SITE_URL`, `NEXT_PUBLIC_SITE_URL`.
Секреты генерируйте командой `openssl rand -hex 32`. Файл `.env` не коммитьте.
После перехода на HTTPS поставьте `ENABLE_HSTS=1`.

## 3. Запуск
```bash
docker compose up -d --build          # база, миграции, сайт
docker compose run --rm migrate npm run db:seed
docker compose run --rm -it migrate npm run admin:create -- you@example.com "Ваше имя" OWNER
```
Проверка: `curl https://echoroom.lv/api/health` → `{"ok":true,"db":"up"}`.

Образ собирается без базы: страницы заранее строятся из исходного контента, а при старте контейнер
сразу обновляет их из базы (нужен `CRON_SECRET`). В логе: `pages refreshed from the database`.

Без Docker запускайте сайт командой `npm run serve` (нужен `CRON_SECRET`): она тоже обновляет страницы после каждого старта.
Иначе после перезапуска сервера страницы могут показывать версию до последних правок в админке.

## 4. Задачи по расписанию
Добавьте в crontab сервера (подставьте домен и секрет):
```
*/5 * * * *  curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://echoroom.lv/api/cron/outbox     # повтор уведомлений
17 3 * * *   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://echoroom.lv/api/cron/retention  # сроки хранения GDPR
```

## 5. Резервные копии
```bash
# ежедневно: дамп базы
docker compose exec -T db pg_dump -U echoroom -Fc echoroom > /backups/echoroom-$(date +%F).dump
# загруженные файлы (если хранятся на диске)
docker run --rm -v echoroom_uploads:/data -v /backups:/backup busybox tar czf /backup/uploads-$(date +%F).tgz -C /data .
```
Храните копии вне сервера (другой регион или облачное хранилище) и удаляйте старше 30 дней.

**Восстановление:**
```bash
docker compose stop app
docker compose exec -T db pg_restore -U echoroom -d echoroom --clean --if-exists < /backups/echoroom-YYYY-MM-DD.dump
docker compose start app
```
Проверяйте восстановление на тестовом сервере хотя бы раз в квартал.

## 6. Обновление
```bash
git pull && docker compose up -d --build
```
Миграции применяются автоматически сервисом `migrate`.

## 7. Подключаемые сервисы (всё необязательно)
| Что | Переменные | Где проверить |
|---|---|---|
| Почта (любой SMTP: Brevo, Mailjet, почта хостинга) | `SMTP_*`, `MAIL_FROM`, `OWNER_NOTIFY_EMAIL` | Админка → Интеграции → «Отправить тестовое письмо» |
| Telegram-бот | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Админка → Интеграции |
| Google Calendar | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` + адрес перенаправления `https://ДОМЕН/api/admin/google/callback` в Google Cloud | Админка → Интеграции → «Подключить» |
| Хранилище файлов Cloudflare R2 / S3 | `STORAGE_DRIVER=s3`, `S3_*` (бакет приватный) | Загрузите трек в портфолио |
| Cloudflare Turnstile | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (до сборки), `TURNSTILE_SECRET_KEY` | Форма заявки показывает проверку |

При переходе с диска на R2 уже загруженные файлы нужно перенести в бакет с теми же путями (папки `audio/` и `img/`).

## 8. Безопасность
- Заголовки: CSP, запрет встраивания во фреймы, `nosniff`, Referrer-Policy, Permissions-Policy, HSTS (по `ENABLE_HSTS`).
- Пароли администраторов — argon2id, блокировка после 5 неудачных попыток, сессии в httpOnly-cookie.
- Токены Google хранятся в базе зашифрованными (AES-256-GCM, ключ из `APP_SECRET`).
- Порт приложения открыт только локально (`127.0.0.1:3000`), наружу — через прокси с HTTPS.
