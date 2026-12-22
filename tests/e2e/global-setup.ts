import "dotenv/config";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import pg from "pg";
import { hash } from "@node-rs/argon2";
import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";
import { TELEGRAM_PORT, type TelegramCall } from "./telegram";
import { MAILBOX_FILE, SMTP_PORT, type Mail } from "./mailbox";

export const E2E_ADMIN = { email: "e2e-admin@example.com", name: "E2E Admin" };

/**
 * 1. Clean test data from previous runs (only rows created by tests: …@example.com).
 * 2. Create the e2e admin with a fresh random password (passed to tests via env).
 * 3. Start a local SMTP sink: the site really sends mail through nodemailer, the sink writes it to a file.
 */
export default async function globalSetup() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const password = `e2e-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  try {
    await client.query(`DELETE FROM "OutboxMessage" WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "email" LIKE '%@example.com') OR "recipient" LIKE '%@example.com'`);
    await client.query(`DELETE FROM "Booking" WHERE "email" LIKE '%@example.com'`);
    await client.query(`DELETE FROM "RateLimitBucket" WHERE "key" LIKE 'booking:%'`);
    await client.query(`DELETE FROM "TelegramBot"`);
    await client.query(`DELETE FROM "TelegramChat" WHERE "id" LIKE '9900%'`);
    await client.query(`DELETE FROM "TelegramRelay" WHERE "chatId" LIKE '9900%'`);
    await client.query(`DELETE FROM "RateLimitBucket" WHERE "key" LIKE 'tg:%'`);
    await client.query(`DELETE FROM "LoginAttempt" WHERE "email" LIKE '%@example.com'`);
    await client.query(
      `INSERT INTO "User" ("id", "email", "name", "passwordHash", "role") VALUES ('e2e-admin', $1, $2, $3, 'OWNER')
       ON CONFLICT ("email") DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash", "isActive" = true, "role" = 'OWNER'`,
      [E2E_ADMIN.email, E2E_ADMIN.name, await hash(password)],
    );
  } finally {
    await client.end();
  }
  process.env.E2E_ADMIN_PASSWORD = password;

  mkdirSync("test-results", { recursive: true });
  const mails: Mail[] = [];
  writeFileSync(MAILBOX_FILE, "[]");
  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ["STARTTLS", "AUTH"],
    logger: false,
    onData(stream, session, cb) {
      simpleParser(stream)
        .then((m) => {
          mails.push({ to: session.envelope.rcptTo.map((r) => r.address), subject: m.subject ?? "", text: m.text ?? "" });
          // Atomic write: readers never see a half-written file.
          writeFileSync(`${MAILBOX_FILE}.tmp`, JSON.stringify(mails, null, 2));
          renameSync(`${MAILBOX_FILE}.tmp`, MAILBOX_FILE);
          cb();
        })
        .catch(cb);
    },
  });
  await new Promise<void>((resolve) => server.listen(SMTP_PORT, "127.0.0.1", resolve));

  // A stand-in for Telegram: remembers what the site sent (GET /calls) and answers like the Bot API.
  const calls: TelegramCall[] = [];
  const bot = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      if (req.url === "/calls") return void res.end(JSON.stringify(calls));
      const method = req.url!.split("/").pop()!;
      calls.push({ method, payload: String(req.headers["content-type"]).includes("json") ? JSON.parse(body) : {} });
      const result = method === "getMe" ? { username: "e2e_studio_bot" } : method === "sendMessage" || method === "copyMessage" ? { message_id: calls.length } : true;
      res.end(JSON.stringify({ ok: true, result }));
    });
  });
  await new Promise<void>((resolve) => bot.listen(TELEGRAM_PORT, "127.0.0.1", resolve));
  return async () => {
    bot.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
}
