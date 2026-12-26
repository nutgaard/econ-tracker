import { sisteDagIMaaned, type Maaned } from "./maaned";

const somDato = (d: Date) => d.toISOString().slice(0, 10);

/** Datoen et antall dager før (negativt) eller etter. */
export function leggTilDager(dato: string, dager: number): string {
  const d = new Date(`${dato}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dager);
  return somDato(d);
}

/** 1. påskedag (gregoriansk, anonym algoritme etter Meeus), «ÅÅÅÅ-MM-DD». */
export function paaskedag(aar: number): string {
  const a = aar % 19;
  const b = Math.floor(aar / 100);
  const c = aar % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const maaned = Math.floor((h + l - 7 * m + 114) / 31);
  const dag = ((h + l - 7 * m + 114) % 31) + 1;
  return somDato(new Date(Date.UTC(aar, maaned - 1, dag)));
}

/** Dager etter påskedag for de bevegelige helligdagene: skjærtorsdag til 2. pinsedag. */
const FRA_PAASKE = [-3, -2, 0, 1, 39, 49, 50];

/**
 * Faste helligdager, pluss julaften og nyttårsaften. De to siste er ikke
 * offentlige helligdager, men bankene og Oslo Børs holder stengt, så det
 * kommer ingen kurs og ingen lønn de dagene.
 */
const FASTE = ["01-01", "05-01", "05-17", "12-24", "12-25", "12-26", "12-31"];

/** Dager uten bankdrift i året (unntatt helger). */
export function stengteDager(aar: number): string[] {
  const paaske = paaskedag(aar);
  return [...FASTE.map((md) => `${aar}-${md}`), ...FRA_PAASKE.map((n) => leggTilDager(paaske, n))];
}

/** Mandag–fredag, og ikke en norsk helligdag, julaften eller nyttårsaften. */
export function erVirkedag(dato: string): boolean {
  const ukedag = new Date(`${dato}T00:00:00Z`).getUTCDay();
  if (ukedag === 0 || ukedag === 6) return false;
  return !stengteDager(Number(dato.slice(0, 4))).includes(dato);
}

/** Siste virkedag i måneden. Månedsavslutningen gjelder denne dagen, rett før lønn. */
export function sisteVirkedag(maaned: Maaned): string {
  const finn = (dato: string): string => (erVirkedag(dato) ? dato : finn(leggTilDager(dato, -1)));
  return finn(sisteDagIMaaned(maaned));
}
