import { tolkAarsark } from "./aarsark";
import { tolkFondskjop } from "./fondskjop";
import { lagImportplan, type Importresultat } from "./importplan";
import type { Oppsett } from "./oppsett";
import type { Rutenett } from "./rutenett";

export const FONDSKJOPSARK = "Fondkjøp";

const erAarsark = (navn: string) => /^\d{4}$/.test(navn.trim());

/**
 * Hele regnearket inn, importplanen ut. Årsarkene heter «2030» osv., og
 * fondstransaksjonene står i «Fondkjøp». Andre ark (f.eks. «Utvikling», som bare
 * henter summer fra årsarkene) hoppes over.
 */
export function tolkRegneark(bok: Record<string, Rutenett>, oppsett: Oppsett): Importresultat {
  try {
    const fond = bok[FONDSKJOPSARK];
    if (!fond) return { type: "feil", feil: [`Fant ikke arket «${FONDSKJOPSARK}»`] };
    const aarsark = Object.keys(bok)
      .filter(erAarsark)
      .sort()
      .map((navn) => tolkAarsark(navn, bok[navn]));
    return lagImportplan(aarsark, tolkFondskjop(fond), oppsett);
  } catch (e) {
    return { type: "feil", feil: [e instanceof Error ? e.message : String(e)] };
  }
}
