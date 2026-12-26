import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Kryptobeholdning, Kryptokilde } from "@/domain/krypto";
import { db } from ".";
import { konto, kryptobeholdning } from "./schema";

/** Alle lagrede beholdninger. Utvalget gjøres av beholdningFor i domenet. */
export async function hentKryptobeholdninger(): Promise<Kryptobeholdning[]> {
  return db()
    .select({
      kontoId: kryptobeholdning.kontoId,
      dato: kryptobeholdning.dato,
      antall: kryptobeholdning.antall,
      kilde: kryptobeholdning.kilde,
    })
    .from(kryptobeholdning);
}

/**
 * Lagrer beholdninger. En ny beholdning med samme konto, dato og kilde erstatter
 * den gamle, så cron kan kjøre flere ganger samme dag. Manuelle røres ikke av hentede.
 */
export async function lagreKryptobeholdninger(beholdninger: readonly Kryptobeholdning[]): Promise<void> {
  if (beholdninger.length === 0) return;
  await db()
    .insert(kryptobeholdning)
    .values([...beholdninger])
    .onConflictDoUpdate({
      target: [kryptobeholdning.kontoId, kryptobeholdning.dato, kryptobeholdning.kilde],
      set: { antall: sql`excluded.antall`, oppdatert: sql`now()` },
    });
}

/**
 * Gjør en konto til kryptokonto, så saldoen regnes ut som beholdning × BTC/NOK.
 * Eiendelstypen settes til «krypto», som aldri får verdsettelsesrabatt.
 */
export async function gjorTilKryptokonto(kontoId: number, kryptokilde: Kryptokilde): Promise<void> {
  await db()
    .update(konto)
    .set({ kryptokilde, kilde: "utregnet", eiendelstype: "krypto" })
    .where(eq(konto.id, kontoId));
}
