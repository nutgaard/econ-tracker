import type { Kilde } from "./konto";
import { sisteKurs } from "./kursvalg";

/** Kjøp (positivt antall) eller salg (negativt antall) av fondsandeler. */
export type Fondstransaksjon = {
  kontoId: number;
  verdipapirId: number;
  /** «ÅÅÅÅ-MM-DD» */
  dato: string;
  antall: number;
  andelskurs: number;
};

/** Andelskursen for et verdipapir på en dag. */
export type Kurs = { verdipapirId: number; dato: string; verdi: number; kilde: Kilde };

export type Fondsstatus = {
  verdipapirId: number;
  beholdning: number;
  /** Innskudd − uttak: kjøpesummen for kjøp minus salgssummen for salg. */
  nettoinnskudd: number;
  /** Andelskursen nåverdien er regnet ut med, eller null om den mangler. */
  kurs: Kurs | null;
  /** Beholdning × andelskurs. Null når fondet har beholdning, men mangler andelskurs. */
  naaverdi: number | null;
  /** Nåverdi − nettoinnskudd. */
  avkastning: number | null;
  /** Avkastning delt på nettoinnskudd. Null når nettoinnskuddet ikke er positivt. */
  avkastningsprosent: number | null;
};

export type Avkastning = Pick<Fondsstatus, "nettoinnskudd" | "naaverdi" | "avkastning" | "avkastningsprosent">;

export type Fondskontostatus = {
  kontoId: number;
  fond: Fondsstatus[];
  /** Summen over fondene. Nåverdien er kontoens utregnede saldo, og null om en andelskurs mangler. */
  total: Avkastning;
  /** Verdipapirer med beholdning som mangler andelskurs. */
  manglerKurs: number[];
};

export type FondskontoInput = {
  kontoId: number;
  /** Status ved utgangen av denne datoen («ÅÅÅÅ-MM-DD»). */
  dato: string;
  transaksjoner: readonly Fondstransaksjon[];
  kurser: readonly Kurs[];
};

const sum = (tall: readonly number[]) => tall.reduce((a, b) => a + b, 0);

/** Avrunder til hele øre, så flyttallsstøy ikke havner i saldoen. */
const tilOere = (belop: number) => Math.round(belop * 100) / 100;

/** Den siste andelskursen på eller før datoen, med manuell foran hentet samme dag. */
export function kursFor(kurser: readonly Kurs[], verdipapirId: number, dato: string): Kurs | null {
  return sisteKurs(
    kurser.filter((k) => k.verdipapirId === verdipapirId),
    dato,
  );
}

const prosent = (avkastning: number | null, nettoinnskudd: number) =>
  avkastning !== null && nettoinnskudd > 0 ? avkastning / nettoinnskudd : null;

function fondsstatus(verdipapirId: number, transaksjoner: readonly Fondstransaksjon[], kurs: Kurs | null): Fondsstatus {
  // Andeler føres med inntil 6 desimaler; avrunding fjerner flyttallsrester, så et fond som er solgt helt ut blir 0.
  const beholdning = Math.round(sum(transaksjoner.map((t) => t.antall)) * 1e6) / 1e6 || 0;
  const nettoinnskudd = tilOere(sum(transaksjoner.map((t) => t.antall * t.andelskurs)));
  const naaverdi = beholdning === 0 ? 0 : kurs ? tilOere(beholdning * kurs.verdi) : null;
  const avkastning = naaverdi === null ? null : tilOere(naaverdi - nettoinnskudd);
  return {
    verdipapirId,
    beholdning,
    nettoinnskudd,
    kurs,
    naaverdi,
    avkastning,
    avkastningsprosent: prosent(avkastning, nettoinnskudd),
  };
}

function total(fond: readonly Fondsstatus[]): Avkastning {
  const nettoinnskudd = tilOere(sum(fond.map((f) => f.nettoinnskudd)));
  const naaverdier = fond.map((f) => f.naaverdi);
  const naaverdi = naaverdier.includes(null) ? null : tilOere(sum(naaverdier as number[]));
  const avkastning = naaverdi === null ? null : tilOere(naaverdi - nettoinnskudd);
  return { nettoinnskudd, naaverdi, avkastning, avkastningsprosent: prosent(avkastning, nettoinnskudd) };
}

/** Beholdning, nettoinnskudd, nåverdi og avkastning per fond og totalt for en fondskonto på en dato. */
export function fondskonto({ kontoId, dato, transaksjoner, kurser }: FondskontoInput): Fondskontostatus {
  const relevante = transaksjoner.filter((t) => t.kontoId === kontoId && t.dato <= dato);
  const verdipapirer = [...new Set(relevante.map((t) => t.verdipapirId))];
  const fond = verdipapirer.map((verdipapirId) =>
    fondsstatus(
      verdipapirId,
      relevante.filter((t) => t.verdipapirId === verdipapirId),
      kursFor(kurser, verdipapirId, dato),
    ),
  );
  return {
    kontoId,
    fond,
    total: total(fond),
    manglerKurs: fond.filter((f) => f.naaverdi === null).map((f) => f.verdipapirId),
  };
}
