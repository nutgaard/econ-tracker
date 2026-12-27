import { markedsverdi, type Bolig } from "./bolig";
import { fondskonto, type Fondstransaksjon, type Kurs } from "./fond";
import { indeksverdier, type Indeks, type Indekskurs } from "./indekskurs";
import { kryptostatus, type Kryptobeholdning } from "./krypto";
import { maalnokkel, type Hentemaal, type Kildestatus, type Kursmaal } from "./kurshenting";
import type { Kilde } from "./konto";
import type { Maaned } from "./maaned";
import type { Naastatussaldo } from "./naastatus";
import { skalHaSaldo, type KontoForUtregning, type SaldoForUtregning } from "./utregning";
import { leggTilDager, sisteVirkedag } from "./virkedag";

/**
 * Hvor gammel en daglig kurs kan være på siste virkedag. Andelskurser kan komme
 * et par virkedager sent, men en eldre kurs betyr at kilden har feilet, og da
 * blir det et hull i stedet for en utdatert saldo.
 */
export const MAKS_KURSALDER_DAGER = 7;

const ferske = <K extends { dato: string }>(kurser: readonly K[], dato: string): K[] => {
  const tidligst = leggTilDager(dato, -MAKS_KURSALDER_DAGER);
  return kurser.filter((k) => k.dato >= tidligst);
};

/** Kursene og beholdningene utkastet og guiden regner ut saldoene fra. Utvalget gjøres her. */
export type Kursdata = {
  verdipapirkurser: readonly Kurs[];
  /** BTC/NOK og boligprisindeksen. */
  indekskurser: readonly Indekskurs[];
  kryptobeholdninger: readonly Kryptobeholdning[];
};

export type UtkastInput = Kursdata & {
  maaned: Maaned;
  /** Saldoene ført eller hentet utenfor en månedsavslutning. Bankkontoene bruker de hentede. */
  naastatussaldoer: readonly Naastatussaldo[];
  kontoer: readonly KontoForUtregning[];
  boliger: readonly Bolig[];
  fondstransaksjoner: readonly Fondstransaksjon[];
  /** Siste henting per datakilde, så et hull kan vise lenke og feilmelding. */
  kildestatuser: readonly Kildestatus[];
};

/** Datakilden bak et hull, fra siste henting. Melding er null når hentingen gikk, men ga for gamle tall. */
export type Datakilde = { navn: string; lenke: string; melding: string | null };

export type Hull =
  /** Kontoen har ingen automatisk kilde, så saldoen må føres. */
  | { kontoId: number; type: "manuell" }
  /** En kurs mangler på eller rett før siste virkedag. */
  | { kontoId: number; type: "mangler kurs"; maal: Kursmaal; kilde: Datakilde | null }
  /** Fondskontoen har ingen fondstransaksjoner ennå. */
  | { kontoId: number; type: "mangler transaksjoner" }
  /** Kryptokontoen mangler en fersk beholdning. */
  | { kontoId: number; type: "mangler beholdning"; kilde: Datakilde | null }
  /** Bankkontoen mangler en fersk saldo fra banken. Føres manuelt. */
  | { kontoId: number; type: "mangler saldo"; kilde: Datakilde | null };

export type Utkast = {
  maaned: Maaned;
  /** Dagen månedsavslutningen gjelder, og som kursene velges fra. */
  sisteVirkedag: string;
  /** Hentede og utregnede saldoer. */
  saldoer: SaldoForUtregning[];
  hull: Hull[];
};

function hullkilde(maal: Hentemaal, kildestatuser: readonly Kildestatus[]): Datakilde | null {
  const status = kildestatuser.find((s) => maalnokkel(s.maal) === maalnokkel(maal));
  return status ? { navn: status.kilde, lenke: status.lenke, melding: status.melding } : null;
}

const manglerKurs = (kontoId: number, maal: Kursmaal, input: UtkastInput): Hull => ({
  kontoId,
  type: "mangler kurs",
  maal,
  kilde: hullkilde(maal, input.kildestatuser),
});

type Kontoutfall = { saldo: SaldoForUtregning } | { hull: Hull[] };

/**
 * En hentet beholdning må være fersk, ellers har kilden feilet. En manuelt ført
 * beholdning gjelder til en ny føres.
 */
function kryptoutfall(kontoId: number, dato: string, input: UtkastInput): Kontoutfall {
  const fersk = ferske(input.kryptobeholdninger, dato);
  const status = kryptostatus({
    kontoId,
    dato,
    beholdninger: input.kryptobeholdninger.filter((b) => b.kilde === "manuell" || fersk.includes(b)),
    kurser: ferske(input.indekskurser, dato),
  });
  if (status.verdi !== null) return { saldo: { kontoId, belop: status.verdi, kilde: "utregnet" } };
  return {
    hull: [
      ...(status.beholdning
        ? []
        : [{ kontoId, type: "mangler beholdning" as const, kilde: hullkilde({ kontoId }, input.kildestatuser) }]),
      ...(status.kurs ? [] : [manglerKurs(kontoId, { indeks: "btc-nok" }, input)]),
    ],
  };
}

function fondsutfall(kontoId: number, dato: string, input: UtkastInput): Kontoutfall {
  const status = fondskonto({
    kontoId,
    dato,
    transaksjoner: input.fondstransaksjoner,
    kurser: ferske(input.verdipapirkurser, dato),
  });
  if (status.fond.length === 0) return { hull: [{ kontoId, type: "mangler transaksjoner" }] };
  if (status.total.naaverdi === null) {
    return { hull: status.manglerKurs.map((verdipapirId) => manglerKurs(kontoId, { verdipapirId }, input)) };
  }
  return { saldo: { kontoId, belop: status.total.naaverdi, kilde: "utregnet" } };
}

/** Boligprisindeksen er månedlig, så den må gjelde akkurat denne måneden. */
function boligutfall(bolig: Bolig, input: UtkastInput): Kontoutfall {
  const indeks = indeksverdier(input.indekskurser, "boligprisindeks").find((i) => i.maaned === input.maaned);
  if (!indeks) return { hull: [manglerKurs(bolig.kontoId, { indeks: "boligprisindeks" }, input)] };
  return { saldo: { kontoId: bolig.kontoId, belop: markedsverdi(bolig, indeks.verdi), kilde: "utregnet" } };
}

/**
 * Saldoen hentet på eller rett før siste virkedag. Den daglige jobben henter om
 * morgenen, så saldoen fra siste virkedag er før lønn. En saldo hentet etterpå
 * brukes ikke, og en eldre enn sju dager betyr at hentingen har feilet.
 */
function bankutfall(kontoId: number, dato: string, input: UtkastInput): Kontoutfall {
  const nyeste = ferske(input.naastatussaldoer, dato)
    .filter((s) => s.kontoId === kontoId && s.kilde === "hentet" && s.dato <= dato)
    .reduce<Naastatussaldo | null>((beste, s) => (beste === null || s.dato > beste.dato ? s : beste), null);
  if (nyeste) return { saldo: { kontoId, belop: nyeste.belop, kilde: "hentet" } };
  return { hull: [{ kontoId, type: "mangler saldo", kilde: hullkilde({ kontoId }, input.kildestatuser) }] };
}

const manuell = (kontoId: number): Kontoutfall => ({ hull: [{ kontoId, type: "manuell" }] });

/** Kontotypen avgjør hvordan saldoen fylles ut. En bolig uten kjøpesum må føres manuelt. */
function kontoutfall(konto: KontoForUtregning, dato: string, input: UtkastInput): Kontoutfall {
  switch (konto.kontotype) {
    case "bank":
      return bankutfall(konto.id, dato, input);
    case "fond":
      return fondsutfall(konto.id, dato, input);
    case "krypto":
      return kryptoutfall(konto.id, dato, input);
    case "bolig": {
      const bolig = input.boliger.find((b) => b.kontoId === konto.id);
      return bolig ? boligutfall(bolig, input) : manuell(konto.id);
    }
    case "manuell":
      return manuell(konto.id);
  }
}

/**
 * Utkastet til månedsavslutning: saldoene som kan hentes eller regnes ut med
 * kursene fra siste virkedag, og hullene som må fylles. Avsluttede kontoer og
 * kontoer som ikke har startet ennå (se startmaaned), tas ikke med.
 */
export function lagUtkast(input: UtkastInput): Utkast {
  const dato = sisteVirkedag(input.maaned);
  const utfall = input.kontoer
    .filter((k) => skalHaSaldo(k, input.maaned))
    .map((k) => kontoutfall(k, dato, input));
  return {
    maaned: input.maaned,
    sisteVirkedag: dato,
    saldoer: utfall.flatMap((u) => ("saldo" in u ? [u.saldo] : [])),
    hull: utfall.flatMap((u) => ("hull" in u ? u.hull : [])),
  };
}

/** En saldo som allerede er lagret i månedsavslutningen. */
export type LagretSaldo = { kontoId: number; kilde: Kilde; overstyrt: boolean };

/** En saldo du har ført eller overstyrt. Utkastet rører den aldri. */
export const erFort = (s: { kilde: Kilde; overstyrt?: boolean }) => s.kilde === "manuell" || Boolean(s.overstyrt);

export type Utkastendringer = {
  /** Saldoer som skal lagres (upsert) med kilden fra utkastet. */
  lagre: SaldoForUtregning[];
  /** Kontoer der en tidligere hentet eller utregnet saldo skal fjernes. */
  fjern: number[];
};

/**
 * Hva som må skrives for at månedsavslutningen skal stemme med utkastet. Førte
 * og overstyrte saldoer står urørt, og en hentet eller utregnet saldo som ikke
 * lenger kan regnes ut, fjernes. Å kjøre det på nytt gir samme resultat.
 */
export function utkastendringer(utkast: Utkast, lagrede: readonly LagretSaldo[]): Utkastendringer {
  const fort = new Set(lagrede.filter(erFort).map((s) => s.kontoId));
  const iUtkast = new Set(utkast.saldoer.map((s) => s.kontoId));
  return {
    lagre: utkast.saldoer.filter((s) => !fort.has(s.kontoId)),
    fjern: lagrede.filter((s) => !erFort(s) && !iUtkast.has(s.kontoId)).map((s) => s.kontoId),
  };
}

/** Hullene som gjenstår når saldoene du har ført, er tatt med. */
export function gjenstaaendeHull(utkast: Utkast, lagrede: readonly LagretSaldo[]): Hull[] {
  const harSaldo = new Set(lagrede.map((s) => s.kontoId));
  return utkast.hull.filter((h) => !harSaldo.has(h.kontoId));
}

const INDEKSNAVN: Record<Indeks, string> = { "btc-nok": "BTC/NOK", boligprisindeks: "boligprisindeks" };

/** Kort tekst om hva som mangler, til guiden og månedssiden. */
export function beskrivHull(hull: Hull): string {
  switch (hull.type) {
    case "manuell":
      return "Føres manuelt";
    case "mangler kurs":
      return "indeks" in hull.maal ? `Mangler ${INDEKSNAVN[hull.maal.indeks]}` : "Mangler andelskurs";
    case "mangler beholdning":
      return "Mangler beholdning";
    case "mangler saldo":
      return "Mangler saldo fra banken";
    case "mangler transaksjoner":
      return "Mangler fondstransaksjoner";
  }
}
