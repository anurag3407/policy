import { readFile } from "node:fs/promises";
import pg from "pg";
import { pgConnectionConfig, resolveDatabaseUrl } from "../lib/db-config.mjs";

const url = resolveDatabaseUrl();
if (!url) throw new Error("Set SUPABASE_DB_URL or DATABASE_URL before running migrations.");
const client = new pg.Client(pgConnectionConfig(url));
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(78465418)");
  await client.query(await readFile(new URL("../db/001-initial.sql", import.meta.url), "utf8"));
  await client.query("COMMIT");
  console.log("Policy Desk database ready.");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
