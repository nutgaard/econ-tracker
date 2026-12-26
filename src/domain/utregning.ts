import { erGjeld, KATEGORIER, type Kategori, type Kilde } from "./konto";
import { maanedFor, type Maaned } from "./maaned";

export type KontoForUtregning = {
  id: number;
  kategori: Kategori;
  /** Dato kontoen ble avsluttet («ÅÅÅÅ-MM-DD»), eller null om den er åpen. */
  avsluttet: string | null;
  /** Første måned kontoen skal ha saldo. Mangler den, gjelder kontoen fra første stund. */
  fraMaaned?: Maaned | null;
};

/** Gjeld lagres som positivt beløp og trekkes fra i utregningene. */
export type SaldoForUtregning = { kontoId: number; belop: number; kilde: Kilde };

export type MaanedInput = {
  maaned: Maaned;
  kontoer: readonly KontoForUtregning[];
  saldoer: readonly SaldoForUtregning[];
};

export type KontoIMaaned = {
  kontoId: number;
  kategori: Kategori;
  /** Null når kontoen mangler saldo denne måneden. */
  saldo: SaldoForUtregning | null;
  /** Saldo delt på sum eiendeler. Null for gjeld, manglende saldo og når sum eiendeler er 0. */
  andelAvFormue: number | null;
};

export type Maanedsresultat = {
  /** Kontoene som har saldo eller skulle hatt det denne måneden. */
  kontoer: KontoIMaaned[];
  /** Kontoer som skulle hatt saldo denne måneden, men ikke har det. */
  mangler: number[];
  sumPerKategori: Record<Kategori, number>;
  sumEiendeler: number;
  sumGjeld: number;
  nettoformue: number;
};

const tommeSummer = (): Record<Kategori, number> =>
  Object.fromEntries(KATEGORIER.map((k) => [k, 0])) as Record<Kategori, number>;

/**
 * Om kontoen skal ha saldo i måneden: den har startet, og den er ikke avsluttet
 * i løpet av måneden eller tidligere.
 */
export function skalHaSaldo(konto: KontoForUtregning, maaned: Maaned): boolean {
  const startet = !konto.fraMaaned || konto.fraMaaned <= maaned;
  const aapen = konto.avsluttet === null || maanedFor(konto.avsluttet) > maaned;
  return startet && aapen;
}

export function beregnMaaned({ maaned, kontoer, saldoer }: MaanedInput): Maanedsresultat {
  const kategoriFor = new Map(kontoer.map((k) => [k.id, k.kategori]));
  const sumPerKategori = saldoer.reduce((summer, s) => {
    const kategori = kategoriFor.get(s.kontoId);
    return kategori ? { ...summer, [kategori]: summer[kategori] + s.belop } : summer;
  }, tommeSummer());
  const sumGjeld = KATEGORIER.filter(erGjeld).reduce((sum, k) => sum + sumPerKategori[k], 0);
  const sumEiendeler = KATEGORIER.filter((k) => !erGjeld(k)).reduce((sum, k) => sum + sumPerKategori[k], 0);
  const saldoFor = new Map(saldoer.map((s) => [s.kontoId, s]));
  const andel = (kategori: Kategori, s: SaldoForUtregning | null) =>
    s && !erGjeld(kategori) && sumEiendeler > 0 ? s.belop / sumEiendeler : null;
  const relevante = kontoer.filter((k) => saldoFor.has(k.id) || skalHaSaldo(k, maaned));
  return {
    kontoer: relevante.map((k) => {
      const s = saldoFor.get(k.id) ?? null;
      return { kontoId: k.id, kategori: k.kategori, saldo: s, andelAvFormue: andel(k.kategori, s) };
    }),
    mangler: relevante.filter((k) => !saldoFor.has(k.id)).map((k) => k.id),
    sumPerKategori,
    sumEiendeler,
    sumGjeld,
    nettoformue: sumEiendeler - sumGjeld,
  };
}
