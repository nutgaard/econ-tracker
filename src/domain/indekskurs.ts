import type { Indeksverdi } from "./bolig";
import type { Kilde } from "./konto";
import { maanedFor } from "./maaned";
import { sisteKurs } from "./kursvalg";

/** Kursserier som ikke hører til et verdipapir. */
export const INDEKSER = ["btc-nok", "boligprisindeks"] as const;
export type Indeks = (typeof INDEKSER)[number];

/**
 * Verdien av en indeks en dag. Boligprisindeksen er månedlig og dateres den
 * første i måneden. En manuell og en hentet kurs kan finnes samme dag.
 */
export type Indekskurs = { indeks: Indeks; dato: string; verdi: number; kilde: Kilde };

/** Den siste kursen for indeksen på eller før datoen, med manuell foran hentet. */
export function indekskursFor(kurser: readonly Indekskurs[], indeks: Indeks, dato: string): Indekskurs | null {
  return sisteKurs(
    kurser.filter((k) => k.indeks === indeks),
    dato,
  );
}

/** Én verdi per måned for en månedlig indeks, eldste først, med manuell foran hentet. */
export function indeksverdier(kurser: readonly Indekskurs[], indeks: Indeks): Indeksverdi[] {
  const perMaaned = Map.groupBy(
    kurser.filter((k) => k.indeks === indeks),
    (k) => maanedFor(k.dato),
  );
  return [...perMaaned]
    .map(([maaned, kandidater]) => ({ maaned, verdi: sisteKurs(kandidater, `${maaned}-31`)!.verdi }))
    .sort((a, b) => a.maaned.localeCompare(b.maaned));
}
