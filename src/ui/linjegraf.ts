/** Ren geometri for linjegrafen: skalaer, linjer med hull, rutenett og årsmerker. */
import type { Trend } from "@/domain/trend";
import { formatKroner } from "./format";

export type Punkt = { x: number; y: number };

export type SerieForGraf = {
  nokkel: string;
  /** Én verdi per måned. Null er et hull og løfter pennen. */
  verdier: readonly (number | null)[];
  /** Trenden for hele perioden. Null eller utelatt gir ingen trendlinje. */
  trend?: Trend | null;
};

type Input = { maaneder: readonly string[]; serier: readonly SerieForGraf[]; bredde: number };

export type Linje = {
  nokkel: string;
  /** SVG-path for strekkene. Tom når serien ikke har to måneder på rad. */
  d: string;
  /** Måneder uten nabo på noen side, som må tegnes som prikk for å synes. */
  punkter: Punkt[];
  /** Trendlinja fra første til siste måned. Kan gå utenfor plottflata, siden skalaen ikke utvides for den. */
  trend: { fra: Punkt; til: Punkt } | null;
};

export type Plottflate = { venstre: number; hoyre: number; topp: number; bunn: number };

export const MARG = { venstre: 56, hoyre: 12, topp: 10, bunn: 28 } as const;

const MAKS_RUTER = 5;

export function hoydeFor(bredde: number): number {
  return Math.max(240, Math.min(340, bredde * 0.42));
}

/** Pent steg (1, 2 eller 5 × 10^k) som deler spennet i høyst fem ruter. */
export function rutesteg(spenn: number): number {
  if (spenn <= 0) return 1;
  const grov = spenn / MAKS_RUTER;
  const tierpotens = 10 ** Math.floor(Math.log10(grov));
  const faktor = [1, 2, 5, 10].find((f) => f * tierpotens >= grov) ?? 10;
  return faktor * tierpotens;
}

const MILLION = 1_000_000;
const millioner = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });

/** Etikett på en rutelinje: «2 mill» når grafen spenner over millioner, ellers kroner. */
function aksetekst(verdi: number, spenn: number): string {
  if (verdi === 0) return "0";
  if (spenn < MILLION) return formatKroner(verdi);
  return `${millioner.format(verdi / MILLION).replace("-", "−")} mill`;
}

export type Aarsmerke = { x: number; etikett: string };

export type Rutelinje = { y: number; etikett: string };

const rund = (v: number) => Math.round(v * 10) / 10;

function segmenter(punkter: readonly (Punkt | null)[]): Punkt[][] {
  return punkter.reduce<Punkt[][]>((stykker, p, i) => {
    if (!p) return stykker;
    const fortsetter = i > 0 && punkter[i - 1] !== null;
    return fortsetter ? [...stykker.slice(0, -1), [...stykker[stykker.length - 1], p]] : [...stykker, [p]];
  }, []);
}

const tilPath = (stykke: readonly Punkt[]) =>
  stykke.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join("");

export function linjegraf({ maaneder, serier, bredde }: Input) {
  const hoyde = hoydeFor(bredde);
  const plott: Plottflate = {
    venstre: MARG.venstre,
    hoyre: bredde - MARG.hoyre,
    topp: MARG.topp,
    bunn: hoyde - MARG.bunn,
  };
  const alle = serier.flatMap((s) => s.verdier.filter((v): v is number => v !== null));
  const steg = rutesteg(Math.max(0, ...alle) - Math.min(0, ...alle));
  const min = Math.min(0, Math.floor(Math.min(0, ...alle) / steg) * steg);
  const maks = Math.max(min + steg, Math.ceil(Math.max(0, ...alle) / steg) * steg);

  const n = maaneder.length;
  const xFor = (i: number) =>
    rund(n <= 1 ? (plott.venstre + plott.hoyre) / 2 : plott.venstre + (i / (n - 1)) * (plott.hoyre - plott.venstre));
  const yFor = (v: number) => rund(plott.topp + (1 - (v - min) / (maks - min)) * (plott.bunn - plott.topp));

  const trendFor = ({ konstantledd, stigning }: Trend) => {
    const punkt = (i: number) => ({ x: xFor(i), y: yFor(konstantledd + stigning * i) });
    return { fra: punkt(0), til: punkt(n - 1) };
  };

  const linjer: Linje[] = serier.map(({ nokkel, verdier, trend }) => {
    const stykker = segmenter(verdier.map((v, i) => (v === null ? null : { x: xFor(i), y: yFor(v) })));
    return {
      nokkel,
      d: stykker.filter((s) => s.length > 1).map(tilPath).join(""),
      punkter: stykker.filter((s) => s.length === 1).map((s) => s[0]),
      trend: trend ? trendFor(trend) : null,
    };
  });

  const rutenett: Rutelinje[] = Array.from({ length: Math.round((maks - min) / steg) + 1 }, (_, i) => {
    const verdi = min + i * steg;
    return { y: yFor(verdi), etikett: aksetekst(verdi, maks - min) };
  });

  const januarer = maaneder.flatMap((m, i) => (m.endsWith("-01") ? [i] : []));
  const aarsmerker: Aarsmerke[] = (januarer.length > 0 || n === 0 ? januarer : [0]).map((i) => ({
    x: xFor(i),
    etikett: maaneder[i].slice(0, 4),
  }));

  return { bredde, hoyde, plott, maaneder: n, linjer, rutenett, aarsmerker, xFor, yFor };
}

export type Linjegraf = ReturnType<typeof linjegraf>;

/** Indeksen til måneden nærmest pekerens x-posisjon, eller null uten måneder. */
export function naermesteMaaned({ plott, maaneder }: Linjegraf, x: number): number | null {
  if (maaneder === 0) return null;
  if (maaneder === 1) return 0;
  const andel = (x - plott.venstre) / (plott.hoyre - plott.venstre);
  return Math.min(maaneder - 1, Math.max(0, Math.round(andel * (maaneder - 1))));
}
