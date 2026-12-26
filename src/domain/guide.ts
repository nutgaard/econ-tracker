import { kursFor, type Fondstransaksjon, type Kurs } from "./fond";
import { indekskursFor, type Indekskurs } from "./indekskurs";
import { beholdningFor, type Kryptobeholdning } from "./krypto";
import { lesBelop } from "./belop";
import { erGjeld, type Kategori } from "./konto";
import { lesMaalnokkel, maalnokkel, type Kursmaal } from "./kurshenting";
import { forrigeMaaned, type Maaned } from "./maaned";
import type { Saldoendring } from "./saldoskjema";
import type { Hull, Hullkilde } from "./utkast";
import type { SaldoForUtregning } from "./utregning";
import { sisteVirkedag } from "./virkedag";

/**
 * Stegene i guiden for månedsavslutning, i rekkefølgen de vises. Guiden er en
 * tilstandsmaskin der tilstanden er steget i adressen, og stegene som finnes,
 * følger av hullene i utkastet.
 */
export const STEG = ["saldoer", "kurser", "transaksjoner", "kontroll", "oppsummering"] as const;
export type Steg = (typeof STEG)[number];

export const STEGNAVN: Record<Steg, string> = {
  saldoer: "Saldoer",
  kurser: "Kurser og beholdninger",
  transaksjoner: "Fondstransaksjoner",
  kontroll: "Kontroll",
  oppsummering: "Oppsummering",
};

export type Guidegrunnlag = { hull: readonly Hull[]; harFondskontoer: boolean };

const erKurshull = (h: Hull) => h.type === "mangler kurs" || h.type === "mangler beholdning";

/**
 * Stegene guiden viser. Uten hull er den bare en bekreftelse. Ellers viser den
 * stegene det finnes hull for, spør om nye fondstransaksjoner og lar deg
 * kontrollere de utregnede verdiene før oppsummeringen.
 */
export function guidesteg({ hull, harFondskontoer }: Guidegrunnlag): Steg[] {
  if (hull.length === 0) return ["oppsummering"];
  const med = (steg: Steg, vis: boolean): Steg[] => (vis ? [steg] : []);
  return [
    ...med("saldoer", hull.some((h) => h.type === "manuell")),
    ...med("kurser", hull.some(erKurshull)),
    ...med("transaksjoner", harFondskontoer || hull.some((h) => h.type === "mangler transaksjoner")),
    "kontroll",
    "oppsummering",
  ];
}

export type Stegposisjon = {
  /** Null når steget er åpnet utenom rekken, f.eks. fra bekreftelsen. */
  nummer: number | null;
  antall: number;
  forrige: Steg | null;
  neste: Steg | null;
};

/** Hvor steget står i rekken, og hvor Tilbake og Neste fører. */
export function stegposisjon(steg: readonly Steg[], gjeldende: Steg): Stegposisjon {
  const i = steg.indexOf(gjeldende);
  if (i === -1) return { nummer: null, antall: steg.length, forrige: "oppsummering", neste: "oppsummering" };
  return {
    nummer: i + 1,
    antall: steg.length,
    forrige: steg[i - 1] ?? null,
    neste: steg[i + 1] ?? null,
  };
}

/** Steget fra adressen. Et ukjent eller manglende steg gir det første. */
export function lesSteg(verdi: unknown, steg: readonly Steg[]): Steg {
  return STEG.includes(verdi as Steg) ? (verdi as Steg) : steg[0];
}

/** Et felt for en saldo som føres manuelt. Gjenbruk er saldoen fra forrige måned. */
export type Saldofelt = { kontoId: number; navn: string; gjenbruk: number | null };

/** Feltnavnet for en saldo i skjemaene i guiden, f.eks. «saldo:4». */
export const saldofeltnavn = (kontoId: number) => `saldo:${kontoId}`;

/** Feltene i saldosteget: én per konto som må føres, med forrige måneds saldo til gjenbruk. */
export function saldofelt(hull: readonly Hull[], forrige: readonly SaldoForUtregning[]): Saldofelt[] {
  return hull
    .filter((h) => h.type === "manuell")
    .map(({ kontoId }) => ({
      kontoId,
      navn: saldofeltnavn(kontoId),
      gjenbruk: forrige.find((s) => s.kontoId === kontoId)?.belop ?? null,
    }));
}

export type Kursgrunnlag = {
  sisteVirkedag: string;
  verdipapirkurser: readonly Kurs[];
  indekskurser: readonly Indekskurs[];
  kryptobeholdninger: readonly Kryptobeholdning[];
};

export type Kursfelt =
  /** En kurs flere kontoer kan mangle. Føres én gang. */
  | { type: "kurs"; navn: string; maal: Kursmaal; kontoer: number[]; gjenbruk: number | null; kilde: Hullkilde | null }
  | { type: "beholdning"; navn: string; kontoId: number; gjenbruk: number | null; kilde: Hullkilde | null };

/** Feltnavnet for en beholdning, f.eks. «beholdning:5». Kurser bruker maalnokkel. */
export const beholdningsfeltnavn = (kontoId: number) => `beholdning:${kontoId}`;

function sisteKjenteKurs(maal: Kursmaal, g: Kursgrunnlag): number | null {
  const kurs =
    "verdipapirId" in maal
      ? kursFor(g.verdipapirkurser, maal.verdipapirId, g.sisteVirkedag)
      : indekskursFor(g.indekskurser, maal.indeks, g.sisteVirkedag);
  return kurs?.verdi ?? null;
}

/**
 * Feltene i kurssteget: én per kurs som mangler, uansett hvor mange kontoer som
 * trenger den, og én per kryptokonto uten fersk beholdning. Gjenbruk er siste
 * kjente verdi på eller før siste virkedag.
 */
export function kursfelt(hull: readonly Hull[], grunnlag: Kursgrunnlag): Kursfelt[] {
  return hull.reduce<Kursfelt[]>((felt, h) => {
    if (h.type === "mangler beholdning") {
      const gjenbruk = beholdningFor(grunnlag.kryptobeholdninger, h.kontoId, grunnlag.sisteVirkedag)?.antall ?? null;
      return [...felt, { type: "beholdning", navn: beholdningsfeltnavn(h.kontoId), kontoId: h.kontoId, gjenbruk, kilde: h.kilde }];
    }
    if (h.type !== "mangler kurs") return felt;
    const navn = maalnokkel(h.maal);
    const finnes = felt.find((f) => f.navn === navn);
    if (finnes?.type === "kurs") {
      return felt.map((f) => (f === finnes ? { ...finnes, kontoer: [...finnes.kontoer, h.kontoId] } : f));
    }
    return [
      ...felt,
      { type: "kurs", navn, maal: h.maal, kontoer: [h.kontoId], gjenbruk: sisteKjenteKurs(h.maal, grunnlag), kilde: h.kilde },
    ];
  }, []);
}

/** Det som føres fra saldo- og kurssteget. */
export type Guideinnforing = {
  saldoer: Saldoendring[];
  verdipapirkurser: Kurs[];
  indekskurser: Indekskurs[];
  kryptobeholdninger: Kryptobeholdning[];
};

export type LestGuideskjema = { type: "ok"; verdi: Guideinnforing } | { type: "feil"; ugyldige: string[] };

type Dager = { maaned: Maaned; sisteVirkedag: string };

type Felttolkning = { gyldig: (n: number) => boolean; legg: (inn: Guideinnforing, verdi: number) => Guideinnforing };

const heltall = (tekst: string | undefined) => (tekst && /^[1-9]\d*$/.test(tekst) ? Number(tekst) : null);

/** Hva et felt i guiden betyr. Ukjente felt gir null og hoppes over. */
function tolkFelt(navn: string, { maaned, sisteVirkedag }: Dager): Felttolkning | null {
  const [type, verdi] = navn.split(":");
  const id = heltall(verdi);
  if (type === "saldo" && id !== null) {
    return {
      gyldig: () => true,
      legg: (inn, belop) => ({ ...inn, saldoer: [...inn.saldoer, { kontoId: id, type: "lagre", belop, kilde: "manuell" }] }),
    };
  }
  if (type === "beholdning" && id !== null) {
    return {
      gyldig: (n) => n >= 0,
      legg: (inn, antall) => ({
        ...inn,
        kryptobeholdninger: [...inn.kryptobeholdninger, { kontoId: id, dato: sisteVirkedag, antall, kilde: "manuell" }],
      }),
    };
  }
  const maal = lesMaalnokkel(navn);
  if (!maal || "kontoId" in maal) return null;
  if ("verdipapirId" in maal) {
    return {
      gyldig: (n) => n > 0,
      legg: (inn, kurs) => ({
        ...inn,
        verdipapirkurser: [
          ...inn.verdipapirkurser,
          { verdipapirId: maal.verdipapirId, dato: sisteVirkedag, verdi: kurs, kilde: "manuell" },
        ],
      }),
    };
  }
  // Boligprisindeksen er månedlig og dateres den første, slik utkastet leser den.
  const dato = maal.indeks === "boligprisindeks" ? `${maaned}-01` : sisteVirkedag;
  return {
    gyldig: (n) => n > 0,
    legg: (inn, kurs) => ({
      ...inn,
      indekskurser: [...inn.indekskurser, { indeks: maal.indeks, dato, verdi: kurs, kilde: "manuell" }],
    }),
  };
}

const TOM: Guideinnforing = { saldoer: [], verdipapirkurser: [], indekskurser: [], kryptobeholdninger: [] };

/**
 * Leser feltene fra saldo- og kurssteget. Saldoer føres manuelt i
 * månedsavslutningen, og kurser og beholdninger føres som manuelle på siste
 * virkedag, så utkastet kan regne ut saldoene. Et tomt felt lar hullet stå.
 */
export function lesGuideskjema(felt: readonly (readonly [string, string])[], dager: Dager): LestGuideskjema {
  const lest = felt.flatMap(([navn, tekst]) => {
    const tolkning = tolkFelt(navn, dager);
    const belop = lesBelop(tekst);
    if (!tolkning || belop.type === "tom") return [];
    return [{ navn, tolkning, verdi: belop.type === "belop" && tolkning.gyldig(belop.belop) ? belop.belop : null }];
  });
  const ugyldige = lest.filter((l) => l.verdi === null).map((l) => l.navn);
  if (ugyldige.length > 0) return { type: "feil", ugyldige };
  return { type: "ok", verdi: lest.reduce((inn, l) => l.tolkning.legg(inn, l.verdi!), TOM) };
}

/** Feltnavnet for å overstyre en utregnet eller hentet saldo, f.eks. «overstyr:2». */
export const overstyringsfeltnavn = (kontoId: number) => `overstyr:${kontoId}`;

export type LesteOverstyringer = { type: "ok"; endringer: Saldoendring[] } | { type: "feil"; ugyldige: string[] };

/**
 * Leser kontrollsteget. En verdi overstyrer den hentede eller utregnede saldoen
 * og beholder kilden. Et tømt felt fjerner en overstyring, så utkastet regner ut
 * saldoen på nytt. Felt for andre kontoer hoppes over.
 */
export function lesOverstyringer(
  felt: readonly (readonly [string, string])[],
  automatiske: readonly SaldoForUtregning[],
): LesteOverstyringer {
  const lest = automatiske.flatMap((saldo) => {
    const tekst = felt.find(([navn]) => navn === overstyringsfeltnavn(saldo.kontoId))?.[1];
    return tekst === undefined ? [] : [{ saldo, belop: lesBelop(tekst) }];
  });
  const ugyldige = lest.filter((l) => l.belop.type === "ugyldig").map((l) => overstyringsfeltnavn(l.saldo.kontoId));
  if (ugyldige.length > 0) return { type: "feil", ugyldige };
  return {
    type: "ok",
    endringer: lest.flatMap(({ saldo, belop }): Saldoendring[] => {
      if (belop.type === "belop") {
        return [{ kontoId: saldo.kontoId, type: "lagre", belop: belop.belop, kilde: saldo.kilde, overstyrt: true }];
      }
      return saldo.overstyrt ? [{ kontoId: saldo.kontoId, type: "fjern" }] : [];
    }),
  };
}

/** Saldoene måneden får: de lagrede, og utkastet for kontoer som ikke har lagret saldo ennå. */
export function medUtkast(
  lagrede: readonly SaldoForUtregning[],
  utkast: readonly SaldoForUtregning[],
): SaldoForUtregning[] {
  const lagret = new Set(lagrede.map((s) => s.kontoId));
  return [...lagrede, ...utkast.filter((s) => !lagret.has(s.kontoId))];
}

export type Oppsummeringsrad = {
  kontoId: number;
  /** Saldoen denne måneden, med kilde. */
  saldo: SaldoForUtregning | null;
  /** Verdier med fortegn: gjeld er negativ. Null når kontoen mangler saldo. */
  forrige: number | null;
  denne: number | null;
  endring: number | null;
};

export type Oppsummering = {
  rader: Oppsummeringsrad[];
  /** Nettoformue forrige måned og denne, og endringen. */
  total: { forrige: number; denne: number; endring: number };
};

type OppsummeringInput = {
  kontoer: readonly { id: number; kategori: Kategori }[];
  forrige: readonly SaldoForUtregning[];
  denne: readonly SaldoForUtregning[];
};

const sum = (tall: readonly number[]) => tall.reduce((a, b) => a + b, 0);
const tilOere = (belop: number) => Math.round(belop * 100) / 100;

/**
 * Endringen fra forrige måned per konto og i nettoformue. Kontoer uten saldo i
 * noen av månedene tas ikke med.
 */
export function oppsummering({ kontoer, forrige, denne }: OppsummeringInput): Oppsummering {
  const rader = kontoer.flatMap(({ id, kategori }): Oppsummeringsrad[] => {
    const fortegn = erGjeld(kategori) ? -1 : 1;
    const fra = forrige.find((s) => s.kontoId === id) ?? null;
    const til = denne.find((s) => s.kontoId === id) ?? null;
    if (!fra && !til) return [];
    const verdiFra = fra && fra.belop * fortegn;
    const verdiTil = til && til.belop * fortegn;
    return [
      {
        kontoId: id,
        saldo: til,
        forrige: verdiFra,
        denne: verdiTil,
        endring: verdiFra === null || verdiTil === null ? null : tilOere(verdiTil - verdiFra),
      },
    ];
  });
  const totalFra = tilOere(sum(rader.map((r) => r.forrige ?? 0)));
  const totalTil = tilOere(sum(rader.map((r) => r.denne ?? 0)));
  return { rader, total: { forrige: totalFra, denne: totalTil, endring: tilOere(totalTil - totalFra) } };
}

/** Fondstransaksjonene etter siste virkedag i måneden før, nyeste først. */
export function nyeTransaksjoner<T extends Fondstransaksjon>(transaksjoner: readonly T[], maaned: Maaned): T[] {
  const forrigeAvslutning = sisteVirkedag(forrigeMaaned(maaned));
  return transaksjoner.filter((t) => t.dato > forrigeAvslutning).sort((a, b) => b.dato.localeCompare(a.dato));
}
