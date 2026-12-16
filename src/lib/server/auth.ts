import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import type { Role, User } from "@/generated/prisma/client";
import { db } from "./db";
import { keyedHash, randomToken, sha256 } from "./crypto";

/**
 * Admin authentication: email + password (argon2id), opaque session token in an
 * httpOnly cookie, only its SHA-256 stored in the database. Brute force is limited
 * per email and per IP. Server Actions get Next.js' built-in Origin check (CSRF).
 */
export const SESSION_COOKIE = "er_admin";
const SESSION_DAYS = 7;
const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;
const LOCK_MINUTES = 15;

// A real hash of a random string: makes unknown-email logins take as long as real ones.
let dummyHash: Promise<string> | null = null;

async function ipHash() {
  const h = await headers();
  return keyedHash(h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown");
}

export type LoginResult = { ok: true } | { ok: false; error: "invalid" | "locked" };

export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase();
  const ip = await ipHash();
  const since = new Date(Date.now() - LOCK_MINUTES * 60_000);
  const [byEmail, byIp] = await Promise.all([
    db.loginAttempt.count({ where: { email, success: false, createdAt: { gt: since } } }),
    db.loginAttempt.count({ where: { ipHash: ip, success: false, createdAt: { gt: since } } }),
  ]);
  if (byEmail >= MAX_FAILS_PER_EMAIL || byIp >= MAX_FAILS_PER_IP) return { ok: false, error: "locked" };

  const user = await db.user.findUnique({ where: { email } });
  dummyHash ??= hash(randomToken());
  let valid = false;
  if (user?.isActive) valid = await verify(user.passwordHash, password).catch(() => false);
  else await verify(await dummyHash, password).catch(() => false); // same timing, result ignored
  await db.loginAttempt.create({ data: { email, ipHash: ip, success: valid } });
  if (!valid || !user) return { ok: false, error: "invalid" };

  const token = randomToken();
  const h = await headers();
  await db.authSession.create({
    data: {
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
      ipHash: ip,
      userAgent: h.get("user-agent")?.slice(0, 200) ?? null,
    },
  });
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await db.auditLog.create({ data: { userId: user.id, action: "auth.login", entity: "User", entityId: user.id } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return { ok: true };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.authSession.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

export type SessionUser = Pick<User, "id" | "email" | "name" | "role">;

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.authSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  const { id, email, name, role } = session.user;
  return { id, email, name, role };
}

/** Use at the top of every admin page and Server Action. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  if (roles && !roles.includes(user.role)) redirect("/admin?error=forbidden");
  return user;
}
