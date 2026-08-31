// Applies db/schema.sql to the database named by DATABASE_URL.
// Idempotent: safe to run more than once.
//
// Cloud-compatible: enables TLS for remote hosts (e.g. Neon) and pins
// search_path server-side via ALTER ROLE instead of relying on the startup
// "options" parameter, which PgBouncer poolers (Neon's -pooler endpoint) do
// not forward.
import { readFile } from "node:fs/promises";
import process from "node:process";

import "dotenv/config";
import pg from "pg";

const schemaName = process.env.PG_SCHEMA ?? "public";

function resolveSsl(connectionString) {
  const url = new URL(connectionString);
  if ((url.searchParams.get("sslmode") ?? "") === "disable") return false;
  if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    const mode = url.searchParams.get("sslmode");
    return { rejectUnauthorized: mode === "verify-ca" || mode === "verify-full" };
  }
  return false;
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: resolveSsl(process.env.DATABASE_URL),
});
await client.connect();

await client.query(`CREATE SCHEMA IF NOT EXISTS ${JSON.stringify(schemaName)}`);
await client.query(`SET search_path TO ${JSON.stringify(schemaName)}`);

// Persist the schema for every future connection of this role, including
// ones opened through a connection pooler that ignores startup parameters.
const alterSql = await client.query(
  `SELECT format(
     'ALTER ROLE %I IN DATABASE %I SET search_path TO %I',
     current_user, current_database(), $1::text
   ) AS sql`,
  [schemaName]
);
await client.query(alterSql.rows[0].sql);

const sql = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
await client.query(sql);

console.log(`Schema "${schemaName}" is up to date.`);
await client.end();