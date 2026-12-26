import "server-only";
import type { Kurs } from "@/domain/fond";
import type { Indekskurs } from "@/domain/indekskurs";
import type { Kryptobeholdning } from "@/domain/krypto";
import { hentKurser } from "./fond";
import { hentKryptobeholdninger } from "./krypto";
import { hentIndekskurser } from "./kurser";

/** Alle kurser og beholdninger utkastet og guiden regner ut saldoene fra. */
export type Kursgrunnlag = {
  verdipapirkurser: Kurs[];
  /** BTC/NOK og boligprisindeksen. */
  indekskurser: Indekskurs[];
  kryptobeholdninger: Kryptobeholdning[];
};

/** Henter alle lagrede kurser og beholdninger. Utvalget gjøres i domenet. */
export async function hentKursgrunnlag(): Promise<Kursgrunnlag> {
  const [verdipapirkurser, btc, boligprisindeks, kryptobeholdninger] = await Promise.all([
    hentKurser(),
    hentIndekskurser("btc-nok"),
    hentIndekskurser("boligprisindeks"),
    hentKryptobeholdninger(),
  ]);
  return { verdipapirkurser, indekskurser: [...btc, ...boligprisindeks], kryptobeholdninger };
}
