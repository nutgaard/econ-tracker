import type { AvslutningForTabell } from "./formuetabell";
import { erGjeld, type Kategori, type Kilde } from "./konto";
import type { SaldoForUtregning } from "./utregning";
import { sisteVirkedag } from "./virkedag";

/** En saldo slik den var en dag utenfor en månedsavslutning. */
export type Naastatussaldo = { kontoId: number; dato: string; belop: number; kilde: Kilde };

type NaastatusInput = {
  kontoer: readonly { id: number; kategori: Kategori; avsluttet: string | null }[];
  /** Siste månedsavslutning. */
  avslutning: AvslutningForTabell | null;
  saldoer: readonly Naastatussaldo[];
  /** Dagens dato. En nåstatus datert senere, f.eks. en årsoppsummering fra importen, gjelder ikke ennå. */
  iDag: string;
};

export type Naastatus = {
  /** Datoen for den nyeste nåstatusen som brukes. Null når alt kommer fra månedsavslutningen. */
  dato: string | null;
  saldoer: SaldoForUtregning[];
  nettoformue: number;
  /** Endring i nettoformue siden siste månedsavslutning. Null uten månedsavslutning. */
  endring: number | null;
};

const nettoformue = (kontoer: NaastatusInput["kontoer"], saldoer: readonly SaldoForUtregning[]) =>
  Math.round(
    saldoer.reduce((sum, s) => {
      const konto = kontoer.find((k) => k.id === s.kontoId);
      return konto ? sum + (erGjeld(konto.kategori) ? -s.belop : s.belop) : sum;
    }, 0) * 100,
  ) / 100;

/**
 * Saldoene akkurat nå: den nyeste nåstatusen per konto etter siste
 * månedsavslutning og ikke etter i dag, ellers saldoen fra månedsavslutningen. Avsluttede kontoer
 * tas ikke med. Null når det ikke finnes noen saldoer.
 */
export function naastatus({ kontoer, avslutning, saldoer, iDag }: NaastatusInput): Naastatus | null {
  const etter = avslutning ? sisteVirkedag(avslutning.maaned) : "";
  const aapne = kontoer.filter((k) => k.avsluttet === null);
  const perKonto = aapne.flatMap((k): { saldo: SaldoForUtregning; dato: string | null }[] => {
    const nyeste = saldoer
      .filter((s) => s.kontoId === k.id && s.dato > etter && s.dato <= iDag)
      .reduce<Naastatussaldo | null>((beste, s) => (beste === null || s.dato > beste.dato ? s : beste), null);
    if (nyeste) return [{ saldo: { kontoId: k.id, belop: nyeste.belop, kilde: nyeste.kilde }, dato: nyeste.dato }];
    const fraAvslutning = avslutning?.saldoer.find((s) => s.kontoId === k.id);
    return fraAvslutning ? [{ saldo: fraAvslutning, dato: null }] : [];
  });
  if (perKonto.length === 0) return null;

  const naa = perKonto.map((p) => p.saldo);
  const datoer = perKonto.flatMap((p) => (p.dato ? [p.dato] : [])).sort();
  const formue = nettoformue(kontoer, naa);
  return {
    dato: datoer.at(-1) ?? null,
    saldoer: naa,
    nettoformue: formue,
    endring: avslutning ? Math.round((formue - nettoformue(kontoer, avslutning.saldoer)) * 100) / 100 : null,
  };
}

/** En saldo i nåstatus hentet fra banken, med gjeld som negativt beløp slik den vises. */
export type HentetNaastatussaldo = { kontoId: number; navn: string; belop: number };

/** Saldoene i nåstatus som er hentet fra banken, i kontorekkefølgen. */
export function hentedeSaldoer(
  { saldoer }: Naastatus,
  kontoer: readonly { id: number; navn: string; kategori: Kategori }[],
): HentetNaastatussaldo[] {
  return kontoer.flatMap((k) => {
    const saldo = saldoer.find((s) => s.kontoId === k.id && s.kilde === "hentet");
    return saldo ? [{ kontoId: k.id, navn: k.navn, belop: erGjeld(k.kategori) ? -saldo.belop : saldo.belop }] : [];
  });
}
