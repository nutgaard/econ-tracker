import type { Maaned } from "../../src/domain/maaned";
import type { Celle, Rutenett } from "./rutenett";

/** En kolonne i et årsark er enten en månedsavslutning eller årsoppsummeringen (nåstatus). */
export type Periode = { type: "maaned"; maaned: Maaned } | { type: "nastatus"; dato: string };

/** Arkets egne summer for en kolonne. Gjeld står med minus. Null når cellen ikke er et tall. */
export type Kontrolltall = {
  likvideMidler: number | null;
  sumEiendeler: number | null;
  sumGjeld: number | null;
  belaaningsgrad: number | null;
  skattemessigFormue: number | null;
  nettoformue: number | null;
};

/** Verdien i en kontorad, med fortegnet fra arket (gjeld er negativ). */
export type Radverdi = { etikett: string; verdi: number };

export type Kolonne = {
  periode: Periode;
  saldoer: Radverdi[];
  /** Ligningsverdien på boligen i kolonnen. */
  formuesverdi: number | null;
  kontrolltall: Kontrolltall;
};

export type Aarsark = {
  aar: number;
  kolonner: Kolonne[];
  /** Blokken «Verdisettingsrabatt»: etikett og sats som andel. */
  rabatter: { etikett: string; sats: number }[];
};

/** Rader som verken er kontoer eller summer (kurser, beholdning og seksjonsoverskrifter). */
const ANDRE_RADER = ["Meta:", "Bitcoinpris", "Pris Index Eiendom", "Coinbase", "Likvide midler:", "Eiendeler:", "Gjeld:"];

const KONTROLLRADER: Record<string, keyof Kontrolltall> = {
  Totalt: "likvideMidler",
  Sum: "sumEiendeler",
  "Sum lån": "sumGjeld",
  Belåningsgrad: "belaaningsgrad",
  "Ligningsverdi:": "skattemessigFormue",
  "Resultat:": "nettoformue",
};

const FORMUESVERDIRAD = "Ligningsverdi";

const RABATTBLOKK = "Verdisettingsrabatt";

const MAANEDSNAVN = [
  "januar",
  "februar",
  "mars",
  "april",
  "mai",
  "juni",
  "juli",
  "august",
  "september",
  "oktober",
  "november",
  "desember",
];

const AARSOPPSUMMERING = ["end-of-year", "nåværende"];

const tekst = (celle: Celle | undefined) => (typeof celle === "string" ? celle.trim() : "");

const erTom = (celle: Celle | undefined) => celle === null || celle === undefined || (typeof celle === "string" && celle.trim() === "");

/**
 * Tolker én overskrift i rad 1. Et tall er kopien av forrige års oppsummering og
 * hoppes over (null). «Januar 2030» og «Februar» er måneder, og «End-of-year»
 * eller «Nåværende» er årets nåstatus.
 */
function tolkOverskrift(celle: Celle, aar: number): Periode | null {
  if (typeof celle === "number") return null;
  const vasket = tekst(celle).toLowerCase();
  if (AARSOPPSUMMERING.includes(vasket)) return { type: "nastatus", dato: `${aar}-12-31` };
  const treff = /^(\p{L}+)(?:\s+(\d{4}))?$/u.exec(vasket);
  const mnd = treff ? MAANEDSNAVN.indexOf(treff[1]) : -1;
  if (!treff || mnd < 0) throw new Error(`Ukjent kolonneoverskrift «${celle}» i arket ${aar}`);
  if (treff[2] && Number(treff[2]) !== aar) throw new Error(`Overskriften «${celle}» hører ikke til arket ${aar}`);
  return { type: "maaned", maaned: `${aar}-${String(mnd + 1).padStart(2, "0")}` };
}

const periodenokkel = (p: Periode) => (p.type === "maaned" ? p.maaned : p.dato);

/** Kolonnene fra B og mot høyre fram til første tomme overskrift. */
function lesKolonner(overskrifter: readonly Celle[], aar: number): { indeks: number; periode: Periode }[] {
  const slutt = overskrifter.findIndex((c, i) => i > 0 && erTom(c));
  const celler = overskrifter.slice(1, slutt < 0 ? undefined : slutt);
  const kolonner = celler.flatMap((celle, i) => {
    const periode = tolkOverskrift(celle, aar);
    return periode ? [{ indeks: i + 1, periode }] : [];
  });
  const nokler = kolonner.map((k) => periodenokkel(k.periode));
  const dobbel = nokler.find((n, i) => nokler.indexOf(n) !== i);
  if (dobbel) throw new Error(`Perioden ${dobbel} står to ganger i arket ${aar}`);
  return kolonner;
}

const tallEllerNull = (celle: Celle | undefined) => (typeof celle === "number" ? celle : null);

type Rad = { etikett: string; celler: readonly Celle[] };

/** Radene med etikett i kolonne A. En etikett som står flere ganger, får « (2)», « (3)» … */
function radene(rutenett: Rutenett): Rad[] {
  const sett = new Map<string, number>();
  return rutenett.slice(1).flatMap((celler) => {
    const navn = tekst(celler[0]);
    if (!navn) return [];
    const antall = (sett.get(navn) ?? 0) + 1;
    sett.set(navn, antall);
    return [{ etikett: antall === 1 ? navn : `${navn} (${antall})`, celler }];
  });
}

const erKontorad = (r: Rad) => !ANDRE_RADER.includes(r.etikett) && !(r.etikett in KONTROLLRADER) && r.etikett !== FORMUESVERDIRAD;

function kontoverdi(rad: Rad, indeks: number, aar: number): Radverdi[] {
  const celle = rad.celler[indeks];
  if (erTom(celle)) return [];
  if (typeof celle !== "number") throw new Error(`«${celle}» i raden «${rad.etikett}» i arket ${aar} er ikke et tall`);
  return [{ etikett: rad.etikett, verdi: celle }];
}

function lesKolonne(rader: readonly Rad[], indeks: number, periode: Periode, aar: number): Kolonne {
  const verdi = (etikett: string) => tallEllerNull(rader.find((r) => r.etikett === etikett)?.celler[indeks]);
  return {
    periode,
    saldoer: rader.filter(erKontorad).flatMap((r) => kontoverdi(r, indeks, aar)),
    formuesverdi: verdi(FORMUESVERDIRAD),
    kontrolltall: Object.fromEntries(
      Object.entries(KONTROLLRADER).map(([etikett, nokkel]) => [nokkel, verdi(etikett)]),
    ) as Kontrolltall,
  };
}

/** Radene under cellen «Verdisettingsrabatt»: etikett i samme kolonne, sats i neste. */
function lesRabatter(rutenett: Rutenett): Aarsark["rabatter"] {
  const rad = rutenett.findIndex((r) => r.some((c) => tekst(c) === RABATTBLOKK));
  if (rad < 0) return [];
  const kol = rutenett[rad].findIndex((c) => tekst(c) === RABATTBLOKK);
  const under = rutenett.slice(rad + 1);
  const slutt = under.findIndex((r) => erTom(r[kol]));
  return under.slice(0, slutt < 0 ? undefined : slutt).flatMap((r) => {
    const sats = tallEllerNull(r[kol + 1]);
    return sats === null ? [] : [{ etikett: tekst(r[kol]), sats }];
  });
}

/** Tolker et årsark («2030») i regnearkets faste oppsett. */
export function tolkAarsark(navn: string, rutenett: Rutenett): Aarsark {
  if (!/^\d{4}$/.test(navn.trim())) throw new Error(`Arket «${navn}» er ikke et årsark`);
  const aar = Number(navn);
  const kolonner = lesKolonner(rutenett[0] ?? [], aar);
  const rader = radene(rutenett);
  return {
    aar,
    kolonner: kolonner.map(({ indeks, periode }) => lesKolonne(rader, indeks, periode, aar)),
    rabatter: lesRabatter(rutenett),
  };
}
