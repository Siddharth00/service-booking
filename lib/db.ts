import "server-only";
import { Pool } from "pg";

// Reuse connections across requests and Next.js development reloads.
const globalForDb = globalThis as typeof globalThis & { postgresPool?: Pool };

export function getDb(): Pool {
  if (!globalForDb.postgresPool) {
    for (const key of ["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE"]) {
      if (!process.env[key]) {
        throw new Error("Database configuration is missing.");
      }
    }

    // node-postgres reads the standard PG* environment variables above.
    const pool = new Pool({
      max: 5,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      statement_timeout: 3000,
      query_timeout: 4000,
    });

    // A database restart can close idle connections. Handle the event without
    // logging connection strings, credentials, or raw driver errors.
    pool.on("error", () => {
      console.error("An idle database connection was lost.");
    });

    globalForDb.postgresPool = pool;
  }

  return globalForDb.postgresPool;
}
