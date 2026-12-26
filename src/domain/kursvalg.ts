import type { Kilde } from "./konto";

type Datert = { dato: string; kilde: Kilde };

/** Hvilken kurs som vinner når flere er ført samme dag: en manuell overstyring går foran. */
const KILDEPRIORITET: Record<Kilde, number> = { manuell: 2, hentet: 1, utregnet: 0 };

const erNyere = (k: Datert, beste: Datert) =>
  k.dato > beste.dato || (k.dato === beste.dato && KILDEPRIORITET[k.kilde] > KILDEPRIORITET[beste.kilde]);

/**
 * Den siste kursen på eller før datoen. Samme dag går manuell foran hentet, men
 * en nyere kurs går foran en eldre uansett kilde: en manuell kurs retter dagen
 * den er ført for (ADR 0005).
 */
export function sisteKurs<K extends Datert>(kurser: readonly K[], dato: string): K | null {
  return kurser
    .filter((k) => k.dato <= dato)
    .reduce<K | null>((beste, k) => (beste === null || erNyere(k, beste) ? k : beste), null);
}
