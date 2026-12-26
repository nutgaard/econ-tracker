import { lesBelop } from "./belop";
import type { Fondstransaksjon, Kurs } from "./fond";

export type Lest<T, Felt extends string> = { type: "ok"; verdi: T } | { type: "feil"; ugyldige: Felt[] };

export type Leser = (tekst: string) => number | string | null;

const DATO = /^\d{4}-\d{2}-\d{2}$/;

export const id: Leser = (tekst) => (/^[1-9]\d*$/.test(tekst.trim()) ? Number(tekst) : null);

/** En dato som finnes i kalenderen, så «2025-02-30» avvises. */
export const dato: Leser = (tekst) => {
  const tid = Date.parse(`${tekst}T00:00:00Z`);
  return DATO.test(tekst) && !Number.isNaN(tid) && new Date(tid).toISOString().startsWith(tekst) ? tekst : null;
};

export const tall =
  (gyldig: (n: number) => boolean): Leser =>
  (tekst) => {
    const lest = lesBelop(tekst);
    return lest.type === "belop" && gyldig(lest.belop) ? lest.belop : null;
  };

/** Leser feltene i rekkefølgen leserne står, og samler opp alle som er ugyldige. */
export function lesFelt<Felt extends string>(
  lesere: Record<Felt, Leser>,
  felt: Record<Felt, string>,
): Lest<Record<Felt, number | string>, Felt> {
  const navn = Object.keys(lesere) as Felt[];
  const verdier = navn.map((n) => [n, lesere[n](felt[n])] as const);
  const ugyldige = verdier.filter(([, v]) => v === null).map(([n]) => n);
  if (ugyldige.length > 0) return { type: "feil", ugyldige };
  return { type: "ok", verdi: Object.fromEntries(verdier) as Record<Felt, number | string> };
}

type Transaksjonsfelt = keyof Fondstransaksjon;

/** Leser skjemaet for en fondstransaksjon. Salg har negativt antall, og antallet kan ikke være 0. */
export function lesFondstransaksjon(
  felt: Record<Transaksjonsfelt, string>,
): Lest<Fondstransaksjon, Transaksjonsfelt> {
  const lest = lesFelt<Transaksjonsfelt>(
    { kontoId: id, verdipapirId: id, dato, antall: tall((n) => n !== 0), andelskurs: tall((n) => n > 0) },
    felt,
  );
  return lest as Lest<Fondstransaksjon, Transaksjonsfelt>;
}

type Kursfelt = "verdipapirId" | "dato" | "verdi";

/** Leser skjemaet for en andelskurs som føres for hånd. */
export function lesAndelskurs(felt: Record<Kursfelt, string>): Lest<Kurs, Kursfelt> {
  const lest = lesFelt<Kursfelt>({ verdipapirId: id, dato, verdi: tall((n) => n > 0) }, felt);
  return lest.type === "ok" ? { type: "ok", verdi: { ...(lest.verdi as Omit<Kurs, "kilde">), kilde: "manuell" } } : lest;
}
