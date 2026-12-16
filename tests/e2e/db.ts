import "dotenv/config";
import pg from "pg";

/** Direct DB access for test setup/cleanup only (snapshots and restores of rows tests change). */
export async function withDb<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export async function snapshot(table: string, where: string, params: unknown[] = []) {
  return withDb(async (c) => (await c.query(`SELECT row_to_json(t) AS r FROM "${table}" t WHERE ${where}`, params)).rows.map((x) => x.r));
}

/** Writes rows captured by snapshot() back (all columns except generated ones). */
export async function restore(table: string, rows: Record<string, unknown>[], key = "id") {
  if (!rows.length) return;
  await withDb(async (c) => {
    const cols = (
      await c.query(`SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND is_generated = 'NEVER' AND column_name <> $2`, [table, key])
    ).rows.map((r) => r.column_name as string);
    const set = cols.map((col) => `"${col}" = r."${col}"`).join(", ");
    for (const row of rows) {
      await c.query(`UPDATE "${table}" t SET ${set} FROM json_populate_record(NULL::"${table}", $1::json) r WHERE t."${key}" = r."${key}"`, [JSON.stringify(row)]);
    }
  });
}
