import { coinbaseSpotkurs } from "./coinbase";
import { coinbaseBeholdning } from "./coinbaseBeholdning";
import { eiendomNorgeIndeks } from "./eiendomNorge";
import { euronextKursadapter } from "./euronext";
import type { Henter, Kursadapter } from "./kursadapter";
import type { Indeks } from "@/domain/indekskurs";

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

/** Beholdningsadapterne som brukes i produksjon, satt opp fra miljøvariablene. */
export function beholdningsadaptere(henter: Henter, env: Record<string, string | undefined>) {
  return {
    coinbase: coinbaseBeholdning({ nokkelnavn: env.COINBASE_KEY_NAME, hemmelighet: env.COINBASE_KEY_SECRET }, henter),
  };
}
