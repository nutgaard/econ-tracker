// Postgres i minnet (PGlite) for integrasjonstester mot src/db.
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../db/schema";

export type Testdb = Awaited<ReturnType<typeof lagTestdb>>;

/** En tom database med alle migreringene i drizzle/ kjørt i journalrekkefølge. */
export async function lagTestdb() {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: join(import.meta.dir, "../../drizzle") });
  return db;
}

let aktiv: Testdb | null = null;

/** Databasen som db() i src/db/index.ts gir under bun test (se preload.ts). */
export function aktivTestdb(): Testdb {
  if (!aktiv) throw new Error("Ingen testdatabase. Kall brukTestdb() først.");
  return aktiv;
}

/** Lager en ny testdatabase og lar modulene i src/db bruke den. */
export async function brukTestdb(): Promise<Testdb> {
  aktiv = await lagTestdb();
  return aktiv;
}
