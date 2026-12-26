import { hentTekst, type Henter, type Kursadapter } from "./kursadapter";

const SPOT_URL = "https://api.coinbase.com/v2/prices/BTC-NOK/spot";

/** Leser `{ data: { amount: "…", currency: "NOK" } }` fra Coinbases offentlige pris-API. */
export function lesCoinbaseSpot(json: string): number {
  const data = (JSON.parse(json) as { data?: { amount?: unknown; currency?: unknown } }).data;
  if (data?.currency !== "NOK") throw new Error("Svaret fra Coinbase er ikke en kurs i NOK");
  const verdi = Number(data.amount);
  if (!Number.isFinite(verdi) || verdi <= 0) throw new Error("Svaret fra Coinbase mangler beløp");
  return verdi;
}

/**
 * BTC/NOK fra Coinbases offentlige spotpris, uten nøkkel. Spotprisen gjelder nå,
 * så den dateres med periodens siste dag (dagens dato). Dager cron hopper over,
 * blir ikke fylt inn i ettertid: oppslag bruker siste kurs på eller før datoen.
 */
export function coinbaseSpotkurs(henter: Henter): Kursadapter {
  return {
    navn: "Coinbase BTC/NOK",
    lenke: "https://www.coinbase.com/price/bitcoin",
    async hent({ til }) {
      return [{ dato: til, verdi: lesCoinbaseSpot(await hentTekst(henter, SPOT_URL)) }];
    },
  };
}
