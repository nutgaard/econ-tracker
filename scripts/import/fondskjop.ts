import type { Celle, Rutenett } from "./rutenett";

/** En rad i fondskjøpsarket. `rad` er radnummeret i arket (fra 1), for feilmeldinger. */
export type Fondskjop = { rad: number; dato: string; fond: string; antall: number; andelskurs: number; konto?: string };

export type Fondsoversikt = { navn: string; identifikator: string };

export type Fondskjopsark = { transaksjoner: Fondskjop[]; verdipapirer: Fondsoversikt[] };

const tekst = (celle: Celle | undefined) => (typeof celle === "string" ? celle.trim() : "");

/** «23.12.2030» blir «2030-12-23». */
function lesDato(celle: Celle | undefined, rad: number): string {
  const treff = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(tekst(celle));
  if (!treff) throw new Error(`Rad ${rad}: «${celle}» er ikke en dato på formen DD.MM.ÅÅÅÅ`);
  const [, dag, mnd, aar] = treff;
  return `${aar}-${mnd}-${dag}`;
}

function lesTall(celle: Celle | undefined, rad: number, felt: string, gyldig: (n: number) => boolean): number {
  if (typeof celle !== "number" || !gyldig(celle)) throw new Error(`Rad ${rad}: ugyldig ${felt} «${celle}»`);
  return celle;
}

/** Transaksjonene i kolonne A–D (og kontoen i kolonne I, om den er fylt ut) fra rad 2 til første rad uten dato. */
function lesTransaksjoner(rutenett: Rutenett): Fondskjop[] {
  const rader = rutenett.slice(1);
  const slutt = rader.findIndex((r) => tekst(r[0]) === "");
  return rader.slice(0, slutt < 0 ? undefined : slutt).map((r, i) => {
    const rad = i + 2;
    const fond = tekst(r[1]);
    if (!fond) throw new Error(`Rad ${rad}: mangler fond`);
    const konto = tekst(r[8]);
    return {
      ...(konto ? { konto } : {}),
      rad,
      dato: lesDato(r[0], rad),
      fond,
      antall: lesTall(r[2], rad, "antall", (n) => n !== 0),
      andelskurs: lesTall(r[3], rad, "andelskurs", (n) => n > 0),
    };
  });
}

/** Radene under hver overskrift «Fond | Oslo Børs Id» i oversiktene til høyre. */
function lesOversikter(rutenett: Rutenett): Fondsoversikt[] {
  const funnet = rutenett.flatMap((rad, r) =>
    rad.flatMap((celle, k) => {
      if (tekst(celle) !== "Fond" || tekst(rad[k + 1]) !== "Oslo Børs Id") return [];
      const under = rutenett.slice(r + 1);
      const slutt = under.findIndex((u) => !tekst(u[k]) || !tekst(u[k + 1]));
      return under.slice(0, slutt < 0 ? undefined : slutt).map((u) => ({ navn: tekst(u[k]), identifikator: tekst(u[k + 1]) }));
    }),
  );
  return funnet.reduce<Fondsoversikt[]>((unike, f) => {
    const kjent = unike.find((u) => u.navn === f.navn);
    if (!kjent) return [...unike, f];
    if (kjent.identifikator !== f.identifikator) throw new Error(`Fondet «${f.navn}» har to ulike identifikatorer`);
    return unike;
  }, []);
}

/** Tolker fondskjøpsarket i regnearkets faste oppsett. */
export function tolkFondskjop(rutenett: Rutenett): Fondskjopsark {
  return { transaksjoner: lesTransaksjoner(rutenett), verdipapirer: lesOversikter(rutenett) };
}
