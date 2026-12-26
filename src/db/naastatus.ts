import "server-only";
import { isNotNull, sql } from "drizzle-orm";
import type { Naastatussaldo } from "@/domain/naastatus";
import type { SaldoForUtregning } from "@/domain/utregning";
import { db } from ".";
import { saldo } from "./schema";

/** Alle saldoer som er ført som nåstatus. Utvalget gjøres av naastatus i domenet. */
export async function hentNaastatussaldoer(): Promise<Naastatussaldo[]> {
  const rader = await db()
    .select({ kontoId: saldo.kontoId, dato: saldo.nastatusDato, belop: saldo.belop, kilde: saldo.kilde })
    .from(saldo)
    .where(isNotNull(saldo.nastatusDato));
  return rader.flatMap((r) => (r.dato === null ? [] : [{ ...r, dato: r.dato }]));
}

/** Lagrer saldoene som nåstatus for datoen. En ny saldo samme dag erstatter den gamle. */
export async function lagreNaastatus(dato: string, saldoer: readonly SaldoForUtregning[]): Promise<void> {
  if (saldoer.length === 0) return;
  await db()
    .insert(saldo)
    .values(saldoer.map((s) => ({ kontoId: s.kontoId, nastatusDato: dato, belop: s.belop, kilde: s.kilde })))
    .onConflictDoUpdate({
      target: [saldo.kontoId, saldo.nastatusDato],
      set: { belop: sql`excluded.belop`, kilde: sql`excluded.kilde`, oppdatert: sql`now()` },
    });
}
