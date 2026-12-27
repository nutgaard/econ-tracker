import { coinbaseSpotkurs } from "./coinbase";
import { eiendomNorgeIndeks } from "./eiendomNorge";
import { euronextKursadapter } from "./euronext";
import type { Henter, Kursadapter } from "./kursadapter";
import { lesBankoppsett, type Bankoppsett } from "@/domain/bank";
import type { Indeks } from "@/domain/indekskurs";
import { feilmelding } from "@/domain/kurshenting";
import { lesNokkel, type Nokkel } from "@/lib/kryptering";
import { sparebank1, type Sparebank1 } from "./sparebank1";

/** Tidsavbrudd per kall, så én treg kilde ikke spiser hele kjøringen. */
const TIDSAVBRUDD_MS = 15_000;

/** `fetch` uten cache og med tidsavbrudd, slik adapterne brukes i produksjon. */
export const henterMedTidsavbrudd: Henter = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIDSAVBRUDD_MS) });

/** Kursadapterne som brukes i produksjon, satt opp fra miljøvariablene. */
export function kursadaptere(henter: Henter, env: Record<string, string | undefined>) {
  return {
    andelskurs: (identifikator: string) => euronextKursadapter(identifikator, henter),
    indekser: {
      "btc-nok": coinbaseSpotkurs(henter),
      boligprisindeks: eiendomNorgeIndeks({ url: env.EIENDOM_NORGE_URL, token: env.EIENDOM_NORGE_TOKEN }, henter),
    } satisfies Record<Indeks, Kursadapter>,
  };
}

export type Bankadapter =
  | { type: "ok"; oppsett: Bankoppsett; bank: Sparebank1; nokkel: Nokkel }
  | { type: "feil"; melding: string };

/** Bankadapteren og nøkkelen til refresh tokenet, satt opp fra miljøvariablene. */
export function bankadapter(henter: Henter, env: Record<string, string | undefined>): Bankadapter {
  const ikkeSattOpp = (grunn: string): Bankadapter => ({ type: "feil", melding: `Bankkoblingen er ikke satt opp: ${grunn}` });
  const lest = lesBankoppsett(env);
  if (lest.type === "feil") return ikkeSattOpp(lest.feil.join(", "));
  try {
    return { type: "ok", oppsett: lest.oppsett, bank: sparebank1(lest.oppsett, henter), nokkel: lesNokkel(env.BANK_TOKEN_KEY) };
  } catch (grunn) {
    return ikkeSattOpp(feilmelding(grunn));
  }
}
