import type { AvslutningForTabell } from "./formuetabell";
import { indekskursFor, type Indekskurs } from "./indekskurs";
import type { Kilde } from "./konto";
import { sisteKurs } from "./kursvalg";
import { sisteDagIMaaned, type Maaned } from "./maaned";
import type { SaldoForUtregning } from "./utregning";

/** Kryptokilder: hvor beholdningen på en kryptokonto kommer fra. */
export const KRYPTOKILDER = ["coinbase", "manuell"] as const;
export type Kryptokilde = (typeof KRYPTOKILDER)[number];

/**
 * Antall BTC på en kryptokonto en dag, hentet fra Coinbase eller ført manuelt.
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

export type Kryptosaldo =
  | { type: "utregnet"; belop: number }
  | { type: "mangler beholdning" }
  | { type: "mangler kurs" };

export type KryptosaldoInput = {
  maaned: Maaned;
  kontoId: number;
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
}: Omit<KryptosaldoInput, "maaned"> & { dato: string }): Kryptostatus {
  const beholdning = beholdningFor(beholdninger, kontoId, dato);
  const kurs = indekskursFor(kurser, "btc-nok", dato);
  const verdi = beholdning && kurs ? tilOere(beholdning.antall * kurs.verdi) : null;
  return { beholdning, kurs, verdi };
}

/** Saldoen en kryptokonto får i månedsavslutningen: beholdning × BTC/NOK ved utgangen av måneden. */
export function kryptosaldo({ maaned, ...rest }: KryptosaldoInput): Kryptosaldo {
  const { beholdning, verdi } = kryptostatus({ ...rest, dato: sisteDagIMaaned(maaned) });
  if (!beholdning) return { type: "mangler beholdning" };
  if (verdi === null) return { type: "mangler kurs" };
  return { type: "utregnet", belop: verdi };
}

/** Utregnede saldoer for kryptokontoene i måneden. Kontoer der det ikke går, utelates. */
export function kryptosaldoer(
  maaned: Maaned,
  kryptokontoer: readonly number[],
  beholdninger: readonly Kryptobeholdning[],
  kurser: readonly Indekskurs[],
): SaldoForUtregning[] {
  return kryptokontoer.flatMap((kontoId): SaldoForUtregning[] => {
    const saldo = kryptosaldo({ maaned, kontoId, beholdninger, kurser });
    return saldo.type === "utregnet" ? [{ kontoId, belop: saldo.belop, kilde: "utregnet" }] : [];
  });
}

/** Legger utregnede kryptosaldoer til hver månedsavslutning. En ført saldo går foran (ADR 0002). */
export function medKryptosaldoer(
  avslutninger: readonly AvslutningForTabell[],
  kryptokontoer: readonly number[],
  beholdninger: readonly Kryptobeholdning[],
  kurser: readonly Indekskurs[],
): AvslutningForTabell[] {
  return avslutninger.map((a) => {
    const fort = new Set(a.saldoer.map((s) => s.kontoId));
    const utregnede = kryptosaldoer(a.maaned, kryptokontoer, beholdninger, kurser).filter((s) => !fort.has(s.kontoId));
    return { maaned: a.maaned, saldoer: [...a.saldoer, ...utregnede] };
  });
}
