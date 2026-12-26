import { coinbaseSpotkurs } from "./coinbase";
import { coinbaseBeholdning } from "./coinbaseBeholdning";
import { eiendomNorgeIndeks } from "./eiendomNorge";
import { euronextKurskilde } from "./euronext";
import type { Henter, Kurskilde } from "./kurskilde";
import type { Indeks } from "@/domain/indekskurs";

/** Kursadapterne som brukes i produksjon, satt opp fra miljøvariablene. */
export function kurskilder(henter: Henter, env: Record<string, string | undefined>) {
  return {
    andelskurs: (identifikator: string) => euronextKurskilde(identifikator, henter),
    indekser: {
      "btc-nok": coinbaseSpotkurs(henter),
      boligprisindeks: eiendomNorgeIndeks({ url: env.EIENDOM_NORGE_URL, token: env.EIENDOM_NORGE_TOKEN }, henter),
    } satisfies Record<Indeks, Kurskilde>,
  };
}

/** Beholdningsadapterne som brukes i produksjon, satt opp fra miljøvariablene. */
export function beholdningskilder(henter: Henter, env: Record<string, string | undefined>) {
  return {
    coinbase: coinbaseBeholdning({ nokkelnavn: env.COINBASE_KEY_NAME, hemmelighet: env.COINBASE_KEY_SECRET }, henter),
  };
}
