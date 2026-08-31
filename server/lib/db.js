import pg from "pg";

import { DATABASE_URL } from "./config.js";

const { Pool } = pg;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

// Cloud providers like Neon require TLS. sslmode=require means "encrypt but
// don't verify the server certificate", matching libpq semantics; verify-ca
// and verify-full additionally check the certificate chain.
export function resolveSsl(connectionString) {
  const url = new URL(connectionString);
  if ((url.searchParams.get("sslmode") ?? "") === "disable") return false;
  if (!LOCAL_HOSTS.has(url.hostname)) {
    const mode = url.searchParams.get("sslmode");
    return {
      rejectUnauthorized: mode === "verify-ca" || mode === "verify-full",
    };
  }
  return false;
}

// Note: search_path is NOT set here via the startup "options" parameter.
// The Neon connection string points at their PgBouncer pooler, which does not
// forward that parameter; scripts/init-db.js instead pins search_path to
// PG_SCHEMA server-side with ALTER ROLE so every pooled connection gets it.
const globalForPg = globalThis;

export const pool =
  globalForPg.pool ??
  new Pool({
    connectionString: DATABASE_URL,
    ssl: resolveSsl(DATABASE_URL),
    max: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pool = pool;
}