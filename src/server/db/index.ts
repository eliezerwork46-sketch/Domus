import * as schema from "./schema";

/**
 * Dual PostgreSQL Database Client:
 * - If DATABASE_URL is configured -> Connects to Supabase PostgreSQL (sa-east-1 Supavisor Pooler 6543) via postgres.js.
 * - If DATABASE_URL is empty -> Boots embedded PGlite local PostgreSQL in ./.pglite for zero-config offline dev & tests.
 */
let cachedDb: unknown = null;

export async function getDb() {
  if (cachedDb) {
    return cachedDb as ReturnType<typeof import("drizzle-orm/pglite").drizzle<typeof schema>>;
  }

  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl) {
    const pgMod = await import("postgres");
    const postgres = pgMod.default ?? (pgMod as unknown as typeof pgMod.default);
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const sqlClient = postgres(dbUrl, { prepare: false, max: 5 });
    cachedDb = drizzle(sqlClient, { schema });
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const dataDir = process.env.VITEST ? "memory://" : "./.pglite";
    const pglite = new PGlite(dataDir);
    cachedDb = drizzle(pglite, { schema });
  }

  return cachedDb as ReturnType<typeof import("drizzle-orm/pglite").drizzle<typeof schema>>;
}
