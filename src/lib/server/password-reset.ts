import "server-only";
import { hash } from "@node-rs/argon2";
import { db } from "./db";
import { keyedHash, randomToken, sha256 } from "./crypto";
import { channels, sendDirect } from "./notify";
import { rateLimit } from "./rate-limit";
import { siteUrl } from "./site-url";

/**
 * "Forgot password" by email. The link works once, for an hour, and never goes through the outbox:
 * its text is visible to administrators there, who could otherwise take over the owner's account.
 */
const TTL_MINUTES = 60;

/** Returns the email to send, or null. The caller answers the same way in both cases. */
export async function createPasswordReset(emailRaw: string, ip: string): Promise<(() => Promise<void>) | null> {
  if (!channels.email()) return null;
  const email = emailRaw.trim().toLowerCase();
  const allowed = (await rateLimit(`reset:ip:${keyedHash(ip)}`, 10, 3600)) && (await rateLimit(`reset:email:${keyedHash(email)}`, 3, 3600));
  if (!allowed) return null;
  const user = await db.user.findUnique({ where: { email } });
  if (!user?.isActive) return null;
  const token = randomToken();
  await db.passwordReset.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + TTL_MINUTES * 60_000) } });
  const body =
    `Здравствуйте!\n\nЧтобы задать новый пароль для админки сайта, откройте ссылку (действует 1 час, один раз):\n` +
    `${siteUrl()}/admin/reset?token=${token}\n\nЕсли вы этого не просили, ничего не делайте: пароль останется прежним.`;
  return () => sendDirect(user.email, "Новый пароль для админки", body);
}

/** Sets the new password, ends every session of the user and lifts the lock after wrong guesses. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const passwordHash = await hash(password);
  return db.$transaction(async (tx) => {
    const r = await tx.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!r || r.expiresAt < new Date() || !r.user.isActive) return false;
    // Deleting the row is the claim: of two simultaneous submits only one gets through.
    if (!(await tx.passwordReset.deleteMany({ where: { id: r.id } })).count) return false;
    await tx.passwordReset.deleteMany({ where: { userId: r.userId } });
    await tx.user.update({ where: { id: r.userId }, data: { passwordHash } });
    await tx.authSession.deleteMany({ where: { userId: r.userId } });
    await tx.loginAttempt.deleteMany({ where: { email: r.user.email, success: false } });
    await tx.auditLog.create({ data: { userId: r.userId, action: "user.password.reset", entity: "User", entityId: r.userId } });
    return true;
  });
}
