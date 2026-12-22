/**
 * Database step of the hosted build, in one process so deploys stay fast:
 * 1. `prisma migrate deploy` — only when the database lacks a migration from prisma/migrations
 *    (or one failed half-way); when in doubt it runs, and Prisma decides.
 * 2. seed defaults and the first owner account (both only fill in what is missing).
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { db } from "./db";
import { seed } from "../prisma/seed";
import { bootstrapAdmin, recoverAdmin } from "./bootstrap-admin";

async function migrationsPending(): Promise<boolean> {
  const local = readdirSync("prisma/migrations", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  try {
    const rows = await db.$queryRaw<{ name: string; done: boolean }[]>`
      SELECT migration_name AS name, finished_at IS NOT NULL AS done FROM "_prisma_migrations" WHERE rolled_back_at IS NULL`;
    const applied = new Set(rows.filter((r) => r.done).map((r) => r.name));
    return rows.some((r) => !r.done) || local.some((name) => !applied.has(name));
  } catch {
    return true; // new database (no migrations table yet) or unreachable: let Prisma report it
  }
}

async function main() {
  if (await migrationsPending()) execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit" });
  else console.log("[prepare-db] migrations up to date");
  await seed();
  await bootstrapAdmin();
  await recoverAdmin();
}

main().finally(() => db.$disconnect());
