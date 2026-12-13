import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { pool } from "../db/index.js";

const DIR = join(process.cwd(), "netlify", "database", "migrations");

/** Runs each migration.sql once, in folder-name order. Safe to call on every start. */
export async function migrate() {
  await pool.query(`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamp DEFAULT now() NOT NULL)`);
  const names = (await readdir(DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const name of names) {
    const done = await pool.query("SELECT 1 FROM _migrations WHERE name = $1", [name]);
    if (done.rowCount) continue;
    const sql = await readFile(join(DIR, name, "migration.sql"), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const stmt of sql.split("--> statement-breakpoint")) {
        if (stmt.trim()) await client.query(stmt);
      }
      await client.query("INSERT INTO _migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
      console.log(`migrated ${name}`);
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  migrate().then(() => pool.end(), (e) => { console.error(e); process.exit(1); });
}
