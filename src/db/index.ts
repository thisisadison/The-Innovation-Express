import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Both `drizzle-orm/node-postgres` and `drizzle-orm/neon-http` expose identical
 * single-statement query builder methods (`.select`, `.insert`, `.update`, `.delete`,
 * `.returning(projection)`). Typing the factory as `NodePgDatabase` avoids TS union
 * overload collapse on `.returning({...})`.
 */
export type AppDatabase = NodePgDatabase<typeof schema>;

export type DatabaseDriver = "pg" | "neon";

export function getDatabaseDriver(): DatabaseDriver {
  const configured = (process.env.DATABASE_DRIVER || "").toLowerCase();
  if (configured === "neon") return "neon";
  if (configured === "pg") return "pg";
  const url = process.env.DATABASE_URL || "";
  if (url.includes(".neon.tech")) return "neon";
  return "pg";
}

declare global {
  // eslint-disable-next-line no-var
  var __iePgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __ieDb: AppDatabase | undefined;
}

/**
 * Lazily initializes the Drizzle PostgreSQL instance so importing server modules
 * during `next build` never crashes when `DATABASE_URL` is absent.
 *
 * Uses `neon-http` when `DATABASE_DRIVER=neon` (for Cloudflare Workers + Neon)
 * and `node-postgres` Pool when `DATABASE_DRIVER=pg` (for local Postgres / Docker).
 */
export function getDb(): AppDatabase {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and set DATABASE_URL."
    );
  }

  const driver = getDatabaseDriver();

  if (driver === "neon") {
    if (!globalThis.__ieDb) {
      const sql = neon(url);
      globalThis.__ieDb = drizzleNeon(sql, { schema }) as unknown as AppDatabase;
    }
    return globalThis.__ieDb;
  }

  if (!globalThis.__iePgPool) {
    globalThis.__iePgPool = new Pool({
      connectionString: url,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
    });
  }

  if (!globalThis.__ieDb) {
    globalThis.__ieDb = drizzlePg(globalThis.__iePgPool, { schema });
  }

  return globalThis.__ieDb;
}

export { schema };
