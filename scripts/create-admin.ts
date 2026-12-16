/**
 * Create or reset an admin account:
 *   npm run admin:create -- owner@example.com "Name" [OWNER|ADMIN|EDITOR]
 * The password is read from the ADMIN_PASSWORD env var or asked for interactively,
 * so it never ends up in shell history or in the code.
 */
import { createInterface } from "node:readline/promises";
import { hash } from "@node-rs/argon2";
import { db } from "./db";

async function main() {
  const [email, name, role = "OWNER"] = process.argv.slice(2);
  if (!email || !name || !["OWNER", "ADMIN", "EDITOR"].includes(role)) {
    console.error('Usage: npm run admin:create -- <email> "<name>" [OWNER|ADMIN|EDITOR]');
    process.exit(1);
  }
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Password (min 12 characters): ");
    rl.close();
  }
  if (password.length < 12) {
    console.error("Password must be at least 12 characters.");
    process.exit(1);
  }
  const passwordHash = await hash(password);
  const user = await db.user.upsert({
    where: { email: email.toLowerCase() },
    update: { name, passwordHash, role: role as "OWNER", isActive: true },
    create: { email: email.toLowerCase(), name, passwordHash, role: role as "OWNER" },
  });
  await db.authSession.deleteMany({ where: { userId: user.id } });
  console.log(`Admin ready: ${user.email} (${user.role})`);
}

main().finally(() => db.$disconnect());
