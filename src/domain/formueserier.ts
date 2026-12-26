import type { Tabellrad } from "./formuetabell";
import type { Maaned } from "./maaned";
import type { Maanedsresultat } from "./utregning";

export type Seriedefinisjon = {
  /** Stabil nøkkel. UI-et knytter farge til nøkkelen, ikke til plassen i lista. */
  nokkel: string;
  navn: string;
  /** Null er et hull, f.eks. skattemessig formue uten formuesverdi for boligen. */
  verdi: (resultat: Maanedsresultat) => number | null;
};

/** Seriene i formuegrafen, i visningsrekkefølge. Ny serie = ny linje her. */
export const FORMUESERIER: readonly Seriedefinisjon[] = [
  { nokkel: "nettoformue", navn: "Nettoformue", verdi: (r) => r.nettoformue },
  { nokkel: "eiendeler", navn: "Eiendeler", verdi: (r) => r.sumEiendeler },
  { nokkel: "gjeld", navn: "Gjeld", verdi: (r) => r.sumGjeld },
  { nokkel: "skattemessig_formue", navn: "Skattemessig formue", verdi: (r) => r.skattemessigFormue },
  {
    nokkel: "bank_og_finans",
    navn: "Bankinnskudd + finansielle investeringer",
    verdi: (r) => r.sumPerKategori.bankinnskudd + r.sumPerKategori.finansielle_investeringer,
  },
];

export type Serie = {
  nokkel: string;
  navn: string;
  /** Én verdi per måned. Null er et hull: måneden har ingen månedsavslutning eller mangler grunnlag. */
  verdier: (number | null)[];
};

export type Formueserier = { maaneder: Maaned[]; serier: Serie[] };

/** Gjør formuetabellens rader om til serier over tid, med null for hull. */
export function formueserier(
  rader: readonly Tabellrad[],
  definisjoner: readonly Seriedefinisjon[] = FORMUESERIER,
): Formueserier {
  return {
    maaneder: rader.map((r) => r.maaned),
    serier: definisjoner.map(({ nokkel, navn, verdi }) => ({
      nokkel,
      navn,
      verdier: rader.map((r) => (r.resultat ? verdi(r.resultat) : null)),
    })),
  };
}
