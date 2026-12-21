// Fails a hosted build early with a clear message instead of a cryptic database error.
const missing = [];
if (!process.env.DATABASE_URL) missing.push("DATABASE_URL — подключите базу: Vercel → проект → Storage → Neon (Postgres) → Connect");
if (!process.env.APP_SECRET || process.env.APP_SECRET.length < 32) missing.push("APP_SECRET — случайная строка из 32+ символов (Settings → Environment Variables)");
if (!process.env.CRON_SECRET) missing.push("CRON_SECRET — случайная строка (Settings → Environment Variables)");
if (missing.length) {
  console.error("\n[echoroom] Не хватает настроек для сборки:\n  - " + missing.join("\n  - ") + "\nДобавьте их и запустите Redeploy.\n");
  process.exit(1);
}
console.log("[echoroom] environment OK");
