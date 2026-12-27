import "server-only";
import { gjenstaaendeHull, lagUtkast, utkastendringer, type Hull, type Utkast } from "@/domain/utkast";
import type { Maaned } from "@/domain/maaned";
import { hentBoliger } from "./bolig";
import { hentFondstransaksjoner } from "./fond";
import { hentKildestatuser } from "./kildestatus";
import { hentKontoerForUtregning } from "./kontoer";
import { hentKursdata } from "./kursdata";
import { hentLagredeSaldoer, lagreUtkastendringer } from "./manedsavslutninger";
import { hentNaastatussaldoer } from "./naastatus";

export type UtkastMedHull = {
  utkast: Utkast;
  /** Hullene som gjenstår når saldoene du har ført, er tatt med. */
  hull: Hull[];
};

async function byggUtkast(maaned: Maaned) {
  const [{ forUtregning }, boliger, fondstransaksjoner, kursdata, kildestatuser, lagrede, naastatussaldoer] =
    await Promise.all([
    hentKontoerForUtregning(),
    hentBoliger(),
    hentFondstransaksjoner(),
    hentKursdata(),
    hentKildestatuser(),
    hentLagredeSaldoer(maaned),
    hentNaastatussaldoer(),
  ]);
  const utkast = lagUtkast({
    maaned,
    kontoer: forUtregning,
    boliger,
    fondstransaksjoner,
    ...kursdata,
    kildestatuser,
    naastatussaldoer,
  });
  return { utkast, lagrede };
}

/** Utkastet for måneden og hullene som gjenstår, uten å skrive noe. */
export async function hentUtkast(maaned: Maaned): Promise<UtkastMedHull> {
  const { utkast, lagrede } = await byggUtkast(maaned);
  return { utkast, hull: gjenstaaendeHull(utkast, lagrede) };
}

/**
 * Lager utkastet for måneden på nytt og lagrer de hentede og utregnede saldoene.
 * Saldoer du har ført eller overstyrt, røres ikke. Trygt å kjøre flere ganger.
 */
export async function lagreUtkast(maaned: Maaned): Promise<UtkastMedHull> {
  const { utkast, lagrede } = await byggUtkast(maaned);
  const endringer = utkastendringer(utkast, lagrede);
  await lagreUtkastendringer(maaned, endringer);
  const etterpaa = lagrede.filter((s) => !endringer.fjern.includes(s.kontoId));
  return { utkast, hull: gjenstaaendeHull(utkast, etterpaa) };
}
