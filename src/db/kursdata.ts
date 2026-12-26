import "server-only";
import type { Kursdata } from "@/domain/utkast";
import { hentKurser } from "./fond";
import { hentKryptobeholdninger } from "./krypto";
import { hentIndekskurser } from "./kurser";

/** Alle lagrede kurser og beholdninger, til utkastet og guiden. Utvalget gjøres i domenet. */
export async function hentKursdata(): Promise<Kursdata> {
  const [verdipapirkurser, btc, boligprisindeks, kryptobeholdninger] = await Promise.all([
    hentKurser(),
    hentIndekskurser("btc-nok"),
    hentIndekskurser("boligprisindeks"),
    hentKryptobeholdninger(),
  ]);
  return { verdipapirkurser, indekskurser: [...btc, ...boligprisindeks], kryptobeholdninger };
}
