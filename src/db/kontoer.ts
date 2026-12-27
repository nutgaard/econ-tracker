import "server-only";
import { and, asc, eq, min, ne } from "drizzle-orm";
import type { Kategori } from "@/domain/konto";
import type { Kontotypeoppsett } from "@/domain/kontotype";
import type { Maaned } from "@/domain/maaned";
import { startmaaned } from "@/domain/startmaaned";
import type { KontoForUtregning } from "@/domain/utregning";
import { db } from ".";
import { konto, manedsavslutning, saldo } from "./schema";

export type Konto = typeof konto.$inferSelect;

export async function hentKontoer(): Promise<Konto[]> {
  return db().select().from(konto).orderBy(asc(konto.kategori), asc(konto.navn));
}

export async function opprettKonto(ny: { navn: string; kategori: Kategori } & Kontotypeoppsett): Promise<void> {
  await db().insert(konto).values(ny);
}

/** Avslutter kontoen fra datoen («ÅÅÅÅ-MM-DD»). Saldoene blir liggende. */
export async function avsluttKonto(id: number, dato: string): Promise<void> {
  await db().update(konto).set({ avsluttet: dato }).where(eq(konto.id, id));
}

export async function gjenaapneKonto(id: number): Promise<void> {
  await db().update(konto).set({ avsluttet: null }).where(eq(konto.id, id));
}

/** Eiendelstype for verdsettelsesrabatt og om gjelden har pant i boligen. */
export async function oppdaterKontoegenskaper(
  id: number,
  egenskaper: { eiendelstype: string | null; pantIBolig: boolean },
): Promise<void> {
  await db().update(konto).set(egenskaper).where(eq(konto.id, id));
}

/**
 * Velger hvordan saldoen på kontoen fylles ut. Sammen med knytningen til banken
 * (src/db/bank.ts) det eneste stedet kontotypen skrives, så utkastet og
 * brukerflaten alltid leser samme kilde (se kildeFor). En bankkonto endres bare
 * ved å koble den fra banken. Saldoer som allerede er ført, blir stående.
 */
export async function settKontotype(id: number, oppsett: Kontotypeoppsett): Promise<void> {
  await db()
    .update(konto)
    .set(oppsett)
    .where(and(eq(konto.id, id), ne(konto.kontotype, "bank")));
}

/** Kontoen slik utregningene, skatten og utkastet trenger den. */
export function tilUtregning(k: Konto, forsteSaldo: Maaned | null): KontoForUtregning {
  return {
    id: k.id,
    kategori: k.kategori,
    avsluttet: k.avsluttet,
    fraMaaned: startmaaned(k.opprettet.toISOString().slice(0, 7), forsteSaldo),
    pantIBolig: k.pantIBolig,
    eiendelstype: k.eiendelstype,
    kontotype: k.kontotype,
  };
}

/** Alle kontoer slik utregningene trenger dem, med startmåneden fra første saldo. */
export async function hentKontoerForUtregning(): Promise<{ kontoer: Konto[]; forUtregning: KontoForUtregning[] }> {
  const [kontoer, forste] = await Promise.all([
    hentKontoer(),
    db()
      .select({ kontoId: saldo.kontoId, maaned: min(manedsavslutning.maned) })
      .from(saldo)
      .innerJoin(manedsavslutning, eq(saldo.manedsavslutningId, manedsavslutning.id))
      .groupBy(saldo.kontoId),
  ]);
  const forsteFor = new Map(forste.map((f) => [f.kontoId, f.maaned]));
  return { kontoer, forUtregning: kontoer.map((k) => tilUtregning(k, forsteFor.get(k.id) ?? null)) };
}
