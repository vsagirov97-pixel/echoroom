import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * One Prisma client per process. In development Next.js reloads modules on every
 * change, so the instance is kept on globalThis to avoid exhausting connections.
 */
const globalForDb = globalThis as unknown as { db?: PrismaClient };

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set — see .env.example");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 10 }) });
}

export const db = globalForDb.db ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

/** Postgres error code for the booking no-overlap exclusion constraint. */
export const EXCLUSION_VIOLATION = "23P01";

/** True if a Prisma/pg error was caused by the no-overlap constraint. */
export function isOverlapError(e: unknown): boolean {
  const text = JSON.stringify(e, Object.getOwnPropertyNames(e ?? {})) + String(e);
  return text.includes(EXCLUSION_VIOLATION) || text.includes("booking_no_overlap");
}
