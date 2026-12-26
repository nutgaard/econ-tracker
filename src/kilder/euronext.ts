import { hentTekst, type Henter, type Kursadapter, type Kurspunkt } from "./kursadapter";

/** Euronext-ticker på formen «ISIN.SYMBOL-MARKED», f.eks. «NO0000000001.TESTFND-WOMF». */
const TICKER = /^[A-Z]{2}[A-Z0-9]{10}\.[A-Z0-9]+-[A-Z]{4}$/;

const URL_BASE = "https://live.euronext.com/en/ajax/AwlHistoricalPrice/getFullDownloadAjax";

const fraNorskDato = (dato: string) => {
  const [dag, maaned, aar] = dato.split("/");
  return `${aar}-${maaned}-${dag}`;
};

const kolonner = (linje: string) => linje.split(";").map((c) => c.trim().replace(/^"|"$/g, ""));

/**
 * Leser Euronexts historiske kurser (CSV, semikolonseparert, nyeste først).
 * Kolonnene leses etter navn, og dager med sluttkurs 0 (stengt børs) hoppes over.
 */
export function lesEuronextCsv(csv: string): Kurspunkt[] {
  const linjer = csv.replace(/^﻿/, "").split(/\r?\n/);
  const header = linjer.findIndex((l) => l.startsWith("Date;"));
  if (header === -1) throw new Error("Svaret fra Euronext mangler kolonneoverskrifter");
  const navn = kolonner(linjer[header]);
  const dato = navn.indexOf("Date");
  const close = navn.indexOf("Close");
  if (close === -1) throw new Error("Svaret fra Euronext mangler kolonnen Close");
  return linjer
    .slice(header + 1)
    .filter((l) => l.trim() !== "")
    .map(kolonner)
    .map((c) => ({ dato: fraNorskDato(c[dato]), verdi: Number(c[close]) }))
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k.dato) && Number.isFinite(k.verdi) && k.verdi > 0);
}

/** Andelskurser fra Oslo Børs via Euronexts CSV-nedlasting. Krever ingen nøkkel. */
export function euronextKursadapter(ticker: string, henter: Henter): Kursadapter {
  return {
    navn: `Euronext ${ticker}`,
    lenke: `https://live.euronext.com/en/product/funds/${ticker}`,
    async hent({ fra, til }) {
      if (!TICKER.test(ticker)) {
        throw new Error(`«${ticker}» er ikke en Euronext-ticker (ISIN.SYMBOL-WOMF)`);
      }
      const url = `${URL_BASE}/${ticker}?format=csv&startdate=${fra}&enddate=${til}`;
      return lesEuronextCsv(await hentTekst(henter, url));
    },
  };
}
