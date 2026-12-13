/**
 * Resolves the PostgreSQL / Supabase connection string from environment variables.
 * Prefers `SUPABASE_DB_URL` when set, falling back to `DATABASE_URL`.
 */
export function resolveDatabaseUrl() {
  return process.env.SUPABASE_DB_URL?.trim() || process.env.DATABASE_URL?.trim() || "";
}

/**
 * Builds `pg` Pool/Client options with automatic TLS for remote databases such as Supabase.
 * @param {string} connectionString
 */
export function pgConnectionConfig(connectionString) {
  let ssl;
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode");
    const isLocal = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "::1";
    if (sslMode !== "disable" && (!isLocal || Boolean(sslMode))) {
      ssl = { rejectUnauthorized: false };
    }
  } catch {
    // Non-URL connection strings fall back to default pg behavior.
  }
  return ssl ? { connectionString, ssl } : { connectionString };
}
