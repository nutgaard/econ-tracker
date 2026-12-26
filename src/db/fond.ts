import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import type { Fondstransaksjon, Kurs } from "@/domain/fond";
import { db } from ".";
import { fondstransaksjon, konto, verdipapir, verdipapirkurs } from "./schema";

export type Verdipapir = typeof verdipapir.$inferSelect;
export type LagretFondstransaksjon = Fondstransaksjon & { id: number };

export async function hentVerdipapirer(): Promise<Verdipapir[]> {
  return db().select().from(verdipapir).orderBy(asc(verdipapir.navn));
}

export async function opprettVerdipapir(nytt: { navn: string; identifikator: string }): Promise<void> {
  await db().insert(verdipapir).values(nytt).onConflictDoNothing({ target: verdipapir.identifikator });
}

/** Alle fondstransaksjoner, nyeste først. */
export async function hentFondstransaksjoner(): Promise<LagretFondstransaksjon[]> {
  return db()
    .select({
      id: fondstransaksjon.id,
      kontoId: fondstransaksjon.kontoId,
      verdipapirId: fondstransaksjon.verdipapirId,
      dato: fondstransaksjon.dato,
      antall: fondstransaksjon.antall,
      andelskurs: fondstransaksjon.andelskurs,
    })
    .from(fondstransaksjon)
    .orderBy(desc(fondstransaksjon.dato), desc(fondstransaksjon.id));
}

export async function leggTilFondstransaksjon(ny: Fondstransaksjon): Promise<void> {
  await db().insert(fondstransaksjon).values(ny);
}

export async function slettFondstransaksjon(id: number): Promise<void> {
  await db().delete(fondstransaksjon).where(eq(fondstransaksjon.id, id));
}

/** Alle lagrede andelskurser. Utvalget gjøres av kursFor i domenet. */
export async function hentKurser(): Promise<Kurs[]> {
  return db()
    .select({
      verdipapirId: verdipapirkurs.verdipapirId,
      dato: verdipapirkurs.dato,
      verdi: verdipapirkurs.verdi,
      kilde: verdipapirkurs.kilde,
    })
    .from(verdipapirkurs);
}

/** Lagrer en kurs. En ny kurs med samme verdipapir, dato og kilde erstatter den gamle. */
export async function lagreKurs(kurs: Kurs): Promise<void> {
  await db()
    .insert(verdipapirkurs)
    .values(kurs)
    .onConflictDoUpdate({
      target: [verdipapirkurs.verdipapirId, verdipapirkurs.dato, verdipapirkurs.kilde],
      set: { verdi: sql`excluded.verdi`, oppdatert: sql`now()` },
    });
}

/** Gjør en konto til fondskonto, så saldoen regnes ut fra transaksjonene. */
export async function gjorTilFondskonto(kontoId: number): Promise<void> {
  await db().update(konto).set({ fondskonto: true, kilde: "utregnet" }).where(eq(konto.id, kontoId));
}
