// Det tynne IO-laget rundt hentingen: kaller adapterne samtidig og gir utfallet
// til de rene funksjonene i domenet, som samler kurser, beholdninger og feil.
import { samleBeholdningsresultater, type Beholdningshentingsresultat, type Beholdningsjobb } from "@/domain/beholdningshenting";
import { samleKursresultater, type Hentejobb, type Kurshentingsresultat } from "@/domain/kurshenting";
import type { Periode } from "./kursadapter";

/** Kjører alle kursjobbene samtidig. En datakilde som feiler, stopper ikke de andre. */
export async function kjorKurshenting(jobber: readonly Hentejobb[], periode: Periode): Promise<Kurshentingsresultat> {
  const utfall = await Promise.allSettled(jobber.map((j) => j.kilde.hent(periode)));
  return samleKursresultater(jobber, utfall);
}

/** Henter beholdningene samtidig. En datakilde som feiler, stopper ikke de andre. */
export async function kjorBeholdningshenting(
  jobber: readonly Beholdningsjobb[],
  iDag: string,
): Promise<Beholdningshentingsresultat> {
  const utfall = await Promise.allSettled(jobber.map((j) => j.kilde.hent()));
  return samleBeholdningsresultater(jobber, utfall, iDag);
}
