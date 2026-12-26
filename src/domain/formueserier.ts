import type { Tabellrad } from "./formuetabell";
import type { Maaned } from "./maaned";
import { trend, type GodRetning, type Trend } from "./trend";
import type { Maanedsresultat } from "./utregning";

export type Seriedefinisjon = {
  /** Stabil nøkkel. UI-et knytter farge til nøkkelen, ikke til plassen i lista. */
  nokkel: string;
  navn: string;
  godRetning: GodRetning;
  /** Null er et hull, f.eks. skattemessig formue uten formuesverdi for boligen. */
  verdi: (resultat: Maanedsresultat) => number | null;
};

/** Seriene i formuegrafen, i visningsrekkefølge. Ny serie = ny linje her. */
export const FORMUESERIER: readonly Seriedefinisjon[] = [
  { nokkel: "nettoformue", navn: "Nettoformue", godRetning: "opp", verdi: (r) => r.nettoformue },
  { nokkel: "eiendeler", navn: "Eiendeler", godRetning: "opp", verdi: (r) => r.sumEiendeler },
  // Gjeld er en positiv sum, så nedgang er bra for formuen.
  { nokkel: "gjeld", navn: "Gjeld", godRetning: "ned", verdi: (r) => r.sumGjeld },
  { nokkel: "skattemessig_formue", navn: "Skattemessig formue", godRetning: "opp", verdi: (r) => r.skattemessigFormue },
  {
    nokkel: "bank_og_finans",
    navn: "Bankinnskudd + finansielle investeringer",
    godRetning: "opp",
    verdi: (r) => r.sumPerKategori.bankinnskudd + r.sumPerKategori.finansielle_investeringer,
  },
];

export type Serie = {
  nokkel: string;
  navn: string;
  godRetning: GodRetning;
  /** Én verdi per måned. Null er et hull: måneden har ingen månedsavslutning eller mangler grunnlag. */
  verdier: (number | null)[];
  /**
   * Siste 12 er de 12 siste månedene på tidsaksen, også når noen av dem er hull.
   * Fraværende (null) når vinduet har færre enn 3 punkter.
   */
  trend: { helePerioden: Trend | null; siste12: Trend | null };
};

/** Vinduet for den korte trenden. Med så få måneder eller færre er den lik trenden for hele perioden. */
const SISTE_MAANEDER = 12;

export type Formueserier = {
  maaneder: Maaned[];
  serier: Serie[];
  /** Om trenden for siste 12 måneder skiller seg fra hele perioden, altså om historikken er lengre enn 12 måneder. */
  siste12ErEgen: boolean;
};

/** Gjør formuetabellens rader om til serier over tid, med null for hull. */
export function formueserier(
  rader: readonly Tabellrad[],
  definisjoner: readonly Seriedefinisjon[] = FORMUESERIER,
): Formueserier {
  return {
    maaneder: rader.map((r) => r.maaned),
    siste12ErEgen: rader.length > SISTE_MAANEDER,
    serier: definisjoner.map(({ nokkel, navn, godRetning, verdi }) => {
      const verdier = rader.map((r) => (r.resultat ? verdi(r.resultat) : null));
      return {
        nokkel,
        navn,
        godRetning,
        verdier,
        trend: {
          helePerioden: trend(verdier),
          siste12: trend(verdier, Math.max(0, verdier.length - SISTE_MAANEDER)),
        },
      };
    }),
  };
}
