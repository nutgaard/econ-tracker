import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import type { Bolig, Indeksverdi } from "@/domain/bolig";
import type { Maaned } from "@/domain/maaned";
import { db } from ".";
import { bolig, boligprisindeks, konto } from "./schema";

export async function hentBoliger(): Promise<Bolig[]> {
  return db().select().from(bolig);
}

/** Fører kjøpesum og indeks ved kjøp. Boligens saldo blir da utregnet. */
export async function lagreBolig(ny: Bolig): Promise<void> {
  await db().batch([
    db()
      .insert(bolig)
      .values(ny)
      .onConflictDoUpdate({
        target: bolig.kontoId,
        set: { kjopesum: ny.kjopesum, indeksVedKjop: ny.indeksVedKjop },
      }),
    db().update(konto).set({ kilde: "utregnet" }).where(eq(konto.id, ny.kontoId)),
  ]);
}

/**
 * Boligprisindeksen per måned, eldste først. Når indekser hentes (#7), er det
 * denne funksjonen som bytter kilde. Formen på svaret er den samme.
 */
export async function hentBoligprisindekser(): Promise<Indeksverdi[]> {
  return db()
    .select({ maaned: boligprisindeks.maned, verdi: boligprisindeks.verdi })
    .from(boligprisindeks)
    .orderBy(asc(boligprisindeks.maned));
}

export async function lagreBoligprisindeks(maaned: Maaned, verdi: number): Promise<void> {
  await db()
    .insert(boligprisindeks)
    .values({ maned: maaned, verdi, kilde: "manuell" })
    .onConflictDoUpdate({ target: boligprisindeks.maned, set: { verdi: sql`excluded.verdi`, kilde: sql`excluded.kilde` } });
}

export async function fjernBoligprisindeks(maaned: Maaned): Promise<void> {
  await db().delete(boligprisindeks).where(eq(boligprisindeks.maned, maaned));
}
