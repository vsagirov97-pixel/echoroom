/**
 * First owner account for hosted test installs (e.g. Render): created from ADMIN_EMAIL and
 * ADMIN_PASSWORD environment variables, and ONLY when the database has no users yet.
 * Never overwrites or re-enables existing accounts; the password is never printed.
 */
import { hash, verify } from "@node-rs/argon2";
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

/**
 * Way back in for an owner who forgot the password and has no email set up on the site: whoever controls
 * the hosting account sets ADMIN_RESET_PASSWORD next to ADMIN_EMAIL and redeploys. Each value is applied
 * once — a forgotten variable never overwrites a password changed later in the admin panel.
 */
export async function recoverAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_RESET_PASSWORD ?? "";
  if (!password) return;
  if (!email) return console.error("[recover-admin] ADMIN_EMAIL is not set — password not changed");
  if (password.length < 12) return console.error("[recover-admin] ADMIN_RESET_PASSWORD must be at least 12 characters — password not changed");
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return console.error("[recover-admin] no user with the email from ADMIN_EMAIL — password not changed");
  if (user.recoveryHash && (await verify(user.recoveryHash, password))) {
    return console.log("[recover-admin] this ADMIN_RESET_PASSWORD was already applied — skipped (the variable can be deleted)");
  }
  const passwordHash = await hash(password);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash, recoveryHash: passwordHash } }),
    db.authSession.deleteMany({ where: { userId: user.id } }),
    db.passwordReset.deleteMany({ where: { userId: user.id } }),
    db.loginAttempt.deleteMany({ where: { email, success: false } }), // lifts the lock after wrong guesses
    db.auditLog.create({ data: { userId: user.id, action: "user.password.recovery", entity: "User", entityId: user.id } }),
  ]);
  console.log("[recover-admin] owner password replaced — delete ADMIN_RESET_PASSWORD now");
}

if (process.argv[1]?.endsWith("bootstrap-admin.ts")) bootstrapAdmin().then(recoverAdmin).finally(() => db.$disconnect());
