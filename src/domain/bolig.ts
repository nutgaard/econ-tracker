import type { AvslutningForTabell } from "./formuetabell";
import type { Maaned } from "./maaned";
import type { SaldoForUtregning } from "./utregning";

/** Kjøpesum (inkludert fellesgjeld) og boligprisindeksen da boligen ble kjøpt. */
export type Bolig = { kontoId: number; kjopesum: number; indeksVedKjop: number };

/**
 * Boligprisindeksen for en måned. Føres manuelt i v1. Når indeksen hentes (#7),
 * kommer verdien fra en kurs for indeksen i stedet, med samme form.
 */
export type Indeksverdi = { maaned: Maaned; verdi: number };

const tilOre = (kroner: number) => Math.round(kroner * 100) / 100;

/** Markedsverdi inkludert fellesgjeld = kjøpesum × indeks nå / indeks ved kjøp. */
export function markedsverdi(bolig: Bolig, indeksNaa: number): number {
  return tilOre((bolig.kjopesum * indeksNaa) / bolig.indeksVedKjop);
}

type BoligsaldoInput = { maaned: Maaned; boliger: readonly Bolig[]; indekser: readonly Indeksverdi[] };

/** Utregnede saldoer for boligene i måneden. Uten indeks for måneden blir det ingen saldo. */
export function boligsaldoer({ maaned, boliger, indekser }: BoligsaldoInput): SaldoForUtregning[] {
  const indeks = indekser.find((i) => i.maaned === maaned);
  if (!indeks) return [];
  return boliger.map((b) => ({ kontoId: b.kontoId, belop: markedsverdi(b, indeks.verdi), kilde: "utregnet" }));
}

/** Legger utregnede boligsaldoer til hver månedsavslutning. En ført saldo går foran. */
export function medBoligsaldoer(
  avslutninger: readonly AvslutningForTabell[],
  boliger: readonly Bolig[],
  indekser: readonly Indeksverdi[],
): AvslutningForTabell[] {
  return avslutninger.map((a) => {
    const fort = new Set(a.saldoer.map((s) => s.kontoId));
    const utregnede = boligsaldoer({ maaned: a.maaned, boliger, indekser }).filter((s) => !fort.has(s.kontoId));
    return { maaned: a.maaned, saldoer: [...a.saldoer, ...utregnede] };
  });
}
