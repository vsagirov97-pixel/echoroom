/**
 * First owner account for hosted test installs (e.g. Render): created from ADMIN_EMAIL and
 * ADMIN_PASSWORD environment variables, and ONLY when the database has no users yet.
 * Never overwrites or re-enables existing accounts; the password is never printed.
 */
import { hash } from "@node-rs/argon2";
import { db } from "./db";

export async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) {
    console.log("[bootstrap-admin] ADMIN_EMAIL / ADMIN_PASSWORD not set — skipped");
    return;
  }
  if ((await db.user.count()) > 0) {
    console.log("[bootstrap-admin] users already exist — skipped");
    return;
  }
  if (password.length < 12) {
    console.error("[bootstrap-admin] ADMIN_PASSWORD must be at least 12 characters — no account created");
    return;
  }
  await db.user.create({ data: { email, name: process.env.ADMIN_NAME || "Владелец", role: "OWNER", passwordHash: await hash(password) } });
  console.log(`[bootstrap-admin] owner account created: ${email}`);
}

if (process.argv[1]?.endsWith("bootstrap-admin.ts")) bootstrapAdmin().finally(() => db.$disconnect());
