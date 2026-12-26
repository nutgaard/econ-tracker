import type { Maaned } from "./maaned";

/** Kjøpesum (inkludert fellesgjeld) og boligprisindeksen da boligen ble kjøpt. */
export type Bolig = { kontoId: number; kjopesum: number; indeksVedKjop: number };

/**
 * Boligprisindeksen for en måned, hentet eller ført manuelt. Lages fra
 * indekskursene med indeksverdier() (manuell går foran hentet).
 */
export type Indeksverdi = { maaned: Maaned; verdi: number };

const tilOre = (kroner: number) => Math.round(kroner * 100) / 100;

/** Markedsverdi inkludert fellesgjeld = kjøpesum × indeks nå / indeks ved kjøp. */
export function markedsverdi(bolig: Bolig, indeksNaa: number): number {
  return tilOre((bolig.kjopesum * indeksNaa) / bolig.indeksVedKjop);
}
