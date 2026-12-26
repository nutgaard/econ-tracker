import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { Kurs } from "@/domain/fond";
import type { Indeks, Indekskurs } from "@/domain/indekskurs";
import { db } from ".";
import { indekskurs, verdipapirkurs } from "./schema";

/** Alle lagrede kurser for en indeks. Utvalget gjøres i domenet (indekskursFor, indeksverdier). */
export async function hentIndekskurser(indeks: Indeks): Promise<Indekskurs[]> {
  return db()
    .select({ indeks: indekskurs.indeks, dato: indekskurs.dato, verdi: indekskurs.verdi, kilde: indekskurs.kilde })
    .from(indekskurs)
    .where(eq(indekskurs.indeks, indeks));
}

const erstattVerdi = { verdi: sql`excluded.verdi`, oppdatert: sql`now()` };

/** Lagrer en indekskurs. En ny kurs med samme indeks, dato og kilde erstatter den gamle. */
export async function lagreIndekskurs(kurs: Indekskurs): Promise<void> {
  await db()
    .insert(indekskurs)
    .values(kurs)
    .onConflictDoUpdate({ target: [indekskurs.indeks, indekskurs.dato, indekskurs.kilde], set: erstattVerdi });
}

export async function fjernIndekskurser(indeks: Indeks, dato: string): Promise<void> {
  await db()
    .delete(indekskurs)
    .where(and(eq(indekskurs.indeks, indeks), eq(indekskurs.dato, dato)));
}

/**
 * Lagrer kursene fra en henting. Upsert per (verdipapir/indeks, dato, kilde) gjør
 * at samme vindu kan hentes på nytt hver dag. Manuelle kurser røres ikke.
 */
export async function lagreHentedeKurser({
  verdipapirkurser,
  indekskurser,
}: {
  verdipapirkurser: readonly Kurs[];
  indekskurser: readonly Indekskurs[];
}): Promise<void> {
  await Promise.all([
    verdipapirkurser.length > 0 &&
      db()
        .insert(verdipapirkurs)
        .values([...verdipapirkurser])
        .onConflictDoUpdate({
          target: [verdipapirkurs.verdipapirId, verdipapirkurs.dato, verdipapirkurs.kilde],
          set: erstattVerdi,
        }),
    indekskurser.length > 0 &&
      db()
        .insert(indekskurs)
        .values([...indekskurser])
        .onConflictDoUpdate({ target: [indekskurs.indeks, indekskurs.dato, indekskurs.kilde], set: erstattVerdi }),
  ]);
}
