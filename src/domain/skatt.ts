import { lesBelop } from "./belop";
import { erGjeld } from "./konto";
import { erKryptokonto } from "./kontotype";
import type { Maaned } from "./maaned";
import type { KontoForUtregning, SaldoForUtregning } from "./utregning";

/** Sats per inntektsår og eiendelstype. 0,2 betyr at 80 % av saldoen regnes med. */
export type Verdsettelsesrabatt = { aar: number; eiendelstype: string; sats: number };

/** Skattemessig verdi av en bolig for et inntektsår, ført fra skattemeldingen. */
export type Formuesverdi = { kontoId: number; aar: number; verdi: number };

export type Skattegrunnlag = {
  verdsettelsesrabatter: readonly Verdsettelsesrabatt[];
  formuesverdier: readonly Formuesverdi[];
};

export const tomtSkattegrunnlag: Skattegrunnlag = { verdsettelsesrabatter: [], formuesverdier: [] };

export function inntektsaar(maaned: Maaned): number {
  return Number(maaned.slice(0, 4));
}

/** Raden for året, ellers siste år før. Tallene for et år kommer gjerne først året etter. */
function sisteKjente<T extends { aar: number }>(rader: readonly T[], aar: number): T | undefined {
  return rader.filter((r) => r.aar <= aar).reduce<T | undefined>((beste, r) => (!beste || r.aar > beste.aar ? r : beste), undefined);
}

/** Satsen for eiendelstypen i året. Typer uten sats (f.eks. krypto) får ingen rabatt. */
export function satsFor(rabatter: readonly Verdsettelsesrabatt[], eiendelstype: string | null | undefined, aar: number): number {
  if (!eiendelstype) return 0;
  return sisteKjente(rabatter.filter((r) => r.eiendelstype === eiendelstype), aar)?.sats ?? 0;
}

type Input = {
  maaned: Maaned;
  kontoer: readonly KontoForUtregning[];
  saldoer: readonly SaldoForUtregning[];
  skattegrunnlag: Skattegrunnlag;
};

/**
 * Sum formuesverdi minus gjeld. Bolig regnes med formuesverdien, andre eiendeler
 * med saldoen fratrukket verdsettelsesrabatten (krypto uten rabatt). Null når en bolig med saldo
 * mangler formuesverdi.
 */
export function skattemessigFormue({ maaned, kontoer, saldoer, skattegrunnlag }: Input): number | null {
  const aar = inntektsaar(maaned);
  const kontoFor = new Map(kontoer.map((k) => [k.id, k]));
  const verdier = saldoer.map((s) => {
    const konto = kontoFor.get(s.kontoId);
    if (!konto) return 0;
    if (erGjeld(konto.kategori)) return -s.belop;
    if (konto.kategori === "bolig") {
      const formuesverdi = sisteKjente(skattegrunnlag.formuesverdier.filter((f) => f.kontoId === s.kontoId), aar);
      return formuesverdi ? formuesverdi.verdi : null;
    }
    if (erKryptokonto(konto)) return s.belop;
    return s.belop * (1 - satsFor(skattegrunnlag.verdsettelsesrabatter, konto.eiendelstype, aar));
  });
  if (verdier.some((v) => v === null)) return null;
  return Math.round(verdier.reduce<number>((sum, v) => sum + (v ?? 0), 0) * 100) / 100;
}

/** Leser en sats skrevet i prosent («20» eller «12,5 %») som andel. Null om den er tom eller ugyldig. */
export function lesSats(tekst: string): number | null {
  const lest = lesBelop(tekst.replace("%", ""));
  if (lest.type !== "belop" || lest.belop < 0 || lest.belop > 100) return null;
  return Math.round(lest.belop * 1000) / 100_000;
}

/** Leser et inntektsår med fire sifre. */
export function lesAar(tekst: string): number | null {
  const vasket = tekst.trim();
  return /^\d{4}$/.test(vasket) ? Number(vasket) : null;
}
