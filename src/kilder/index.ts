import { coinbaseSpotkurs } from "./coinbase";
import { eiendomNorgeIndeks } from "./eiendomNorge";
import { euronextKursadapter } from "./euronext";
import type { Henter, Kursadapter } from "./kursadapter";
import { lesBankoppsett, type Bankoppsett } from "@/domain/bank";
import type { Indeks } from "@/domain/indekskurs";
import { feilmelding } from "@/domain/kurshenting";
import { lesNokkel, type Nokkel } from "@/lib/kryptering";
import { sparebank1, type Sparebank1 } from "./sparebank1";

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
  const lest = lesBankoppsett(env);
  if (lest.type === "feil") return { type: "feil", melding: `Bankkoblingen er ikke satt opp: ${lest.feil.join(", ")}` };
  try {
    return { type: "ok", oppsett: lest.oppsett, bank: sparebank1(lest.oppsett, henter), nokkel: lesNokkel(env.BANK_TOKEN_KEY) };
  } catch (grunn) {
    return { type: "feil", melding: `Bankkoblingen er ikke satt opp: ${feilmelding(grunn)}` };
  }
}
