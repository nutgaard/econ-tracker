// Det tynne IO-laget rundt hentingen: kaller adapterne samtidig og gir utfallet
// til de rene funksjonene i domenet, som samler kurser og feil.
import { samleKursresultater, type Hentejobb, type Kurshentingsresultat } from "@/domain/kurshenting";
import type { Periode } from "./kursadapter";

/** Kjører alle kursjobbene samtidig. En datakilde som feiler, stopper ikke de andre. */
export async function kjorKurshenting(jobber: readonly Hentejobb[], periode: Periode): Promise<Kurshentingsresultat> {
  const utfall = await Promise.allSettled(jobber.map((j) => j.kilde.hent(periode)));
  return samleKursresultater(jobber, utfall);
}
