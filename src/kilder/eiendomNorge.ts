import { erMaaned } from "@/domain/maaned";
import { hentTekst, type Henter, type Kursadapter, type Kurspunkt } from "./kursadapter";

export type EiendomNorgeOppsett = { url?: string; token?: string };

/**
 * Leser `[{ "maaned": "ÅÅÅÅ-MM", "verdi": 123.4 }]`. En indeksverdi gjelder hele
 * måneden og lagres datert den første i måneden.
 */
export function lesIndeksverdier(json: string): Kurspunkt[] {
  const liste: unknown = JSON.parse(json);
  if (!Array.isArray(liste)) throw new Error("Svaret er ikke en liste med indeksverdier");
  return liste.map((rad: { maaned?: unknown; verdi?: unknown }) => {
    const verdi = Number(rad.verdi);
    if (typeof rad.maaned !== "string" || !erMaaned(rad.maaned) || !Number.isFinite(verdi) || verdi <= 0) {
      throw new Error(`Ugyldig indeksverdi: ${JSON.stringify(rad)}`);
    }
    return { dato: `${rad.maaned}-01`, verdi };
  });
}

/**
 * Boligprisindeksen fra Eiendom Norge. Det finnes ikke noe stabilt, offentlig API
 * (statistikkbanken krever en sesjonsbundet token), så adapteren henter bare fra
 * et endepunkt som er satt opp med `EIENDOM_NORGE_URL` (og eventuelt
 * `EIENDOM_NORGE_TOKEN`). Uten det feiler den, og indeksen blir et hull som fylles
 * manuelt.
 */
export function eiendomNorgeIndeks({ url, token }: EiendomNorgeOppsett, henter: Henter): Kursadapter {
  return {
    navn: "Eiendom Norge boligprisindeks",
    lenke: "https://eiendomnorge.no/boligprisstatistikk/",
    async hent() {
      if (!url) throw new Error("Henting av boligprisindeksen er ikke satt opp (EIENDOM_NORGE_URL)");
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      return lesIndeksverdier(await hentTekst(henter, url, { headers }));
    },
  };
}
