/** PROTOTYPE: Utvikling-kortet med trend, med oppdiktede eksempeldata. Bare i dev. Kastes etterpå. */
import type { Formueserier } from "@/domain/formueserier";
import { Page } from "@/ui/Page";
import { UtviklingPrototype } from "../../(app)/Utvikling.prototype";

const N = 30;
const maaneder = Array.from({ length: N }, (_, i) => {
  const m = 6 + i; // fra 2024-07
  return `${2024 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
});
const HULL = new Set([8, 9]); // to måneder uten månedsavslutning

const stoy = (i: number, a: number) => Math.round(a * Math.sin(i * 1.7) + a * 0.6 * Math.cos(i * 0.9));
/** Knekk: de siste 12 månedene går serien med en annen fart. */
const knekk = (i: number, start: number, foer: number, etter: number, s: number) =>
  start + foer * Math.min(i, N - 12) + etter * Math.max(0, i - (N - 12)) + stoy(i, s);

const bank = maaneder.map((_, i) => knekk(i, 600_000, 15_000, 32_000, 30_000));
const eiendeler = maaneder.map((_, i) => bank[i] + knekk(i, 3_900_000, 20_000, 5_000, 40_000));
const gjeld = maaneder.map((_, i) => knekk(i, 3_200_000, -9_000, -15_000, 3_000));
const netto = maaneder.map((_, i) => eiendeler[i] - gjeld[i]);
const skatt = maaneder.map((_, i) => (i < 4 ? null : Math.round(netto[i] * 0.35 - 900_000)));

const vis = (v: (number | null)[]) => v.map((x, i) => (HULL.has(i) ? null : x));

const data: Formueserier = {
  maaneder,
  serier: [
    { nokkel: "nettoformue", navn: "Nettoformue", verdier: vis(netto) },
    { nokkel: "eiendeler", navn: "Eiendeler", verdier: vis(eiendeler) },
    { nokkel: "gjeld", navn: "Gjeld", verdier: vis(gjeld) },
    { nokkel: "skattemessig_formue", navn: "Skattemessig formue", verdier: vis(skatt) },
    { nokkel: "bank_og_finans", navn: "Bankinnskudd + finansielle investeringer", verdier: vis(bank) },
  ],
};

export default function TrendPrototypePage() {
  return (
    <Page>
      <UtviklingPrototype data={data} />
    </Page>
  );
}
