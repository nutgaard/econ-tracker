import { indekskursFor, type Indekskurs } from "./indekskurs";
import type { Kilde } from "./konto";
import { sisteKurs } from "./kursvalg";

/**
 * Kryptokilder: hvor beholdningen på en kryptokonto kommer fra. Beholdningen føres
 * for hånd; «coinbase» står bare igjen i databaseenumet fra en tidligere automatisk henting.
 */
export const KRYPTOKILDER = ["coinbase", "manuell"] as const;
export type Kryptokilde = (typeof KRYPTOKILDER)[number];

/**
 * Antall BTC på en kryptokonto en dag, ført manuelt (eldre beholdninger kan være hentet).
 * En manuell og en hentet beholdning kan finnes samme dag, og den manuelle går foran.
 */
export type Kryptobeholdning = { kontoId: number; dato: string; antall: number; kilde: Kilde };

/** Den siste beholdningen på kontoen på eller før datoen, med manuell foran hentet. */
export function beholdningFor(
  beholdninger: readonly Kryptobeholdning[],
  kontoId: number,
  dato: string,
): Kryptobeholdning | null {
  return sisteKurs(
    beholdninger.filter((b) => b.kontoId === kontoId),
    dato,
  );
}

export type KryptostatusInput = {
  kontoId: number;
  /** Status ved utgangen av denne datoen («ÅÅÅÅ-MM-DD»). */
  dato: string;
  beholdninger: readonly Kryptobeholdning[];
  kurser: readonly Indekskurs[];
};

const tilOere = (belop: number) => Math.round(belop * 100) / 100;

export type Kryptostatus = {
  beholdning: Kryptobeholdning | null;
  kurs: Indekskurs | null;
  /** Beholdning × BTC/NOK, avrundet til øre. Null når beholdning eller kurs mangler. */
  verdi: number | null;
};

/** Beholdningen, BTC/NOK-kursen og verdien på en kryptokonto ved utgangen av datoen. */
export function kryptostatus({
  kontoId,
  dato,
  beholdninger,
  kurser,
}: KryptostatusInput): Kryptostatus {
  const beholdning = beholdningFor(beholdninger, kontoId, dato);
  const kurs = indekskursFor(kurser, "btc-nok", dato);
  const verdi = beholdning && kurs ? tilOere(beholdning.antall * kurs.verdi) : null;
  return { beholdning, kurs, verdi };
}
