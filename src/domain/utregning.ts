import { erGjeld, KATEGORIER, type Kategori, type Kilde } from "./konto";
import type { Kontotype } from "./kontotype";
import { maanedFor, type Maaned } from "./maaned";
import { skattemessigFormue, tomtSkattegrunnlag, type Skattegrunnlag } from "./skatt";

/** En konto slik utregningene, skatten og utkastet trenger den. Lages ett sted (tilUtregning). */
export type KontoForUtregning = {
  id: number;
  kategori: Kategori;
  /** Dato kontoen ble avsluttet («ÅÅÅÅ-MM-DD»), eller null om den er åpen. */
  avsluttet: string | null;
  /** Første måned kontoen skal ha saldo (se startmaaned). Null betyr fra første stund. */
  fraMaaned: Maaned | null;
  /** Gjeld med pant i boligen (boliglån, fellesgjeld) teller med i belåningsgraden. */
  pantIBolig: boolean;
  /** Eiendelstype for verdsettelsesrabatt. Null gir full verdi. */
  eiendelstype: string | null;
  /** Hvordan saldoen fylles ut, og dermed kilden (se kildeFor). */
  kontotype: Kontotype;
};

/** Gjeld lagres som positivt beløp og trekkes fra i utregningene. */
export type SaldoForUtregning = {
  kontoId: number;
  belop: number;
  kilde: Kilde;
  /** En hentet eller utregnet saldo som er rettet for hånd. */
  overstyrt?: boolean;
};

export type MaanedInput = {
  maaned: Maaned;
  kontoer: readonly KontoForUtregning[];
  saldoer: readonly SaldoForUtregning[];
  /** Verdsettelsesrabatter og formuesverdier. Uten dette regnes alt med full verdi. */
  skattegrunnlag?: Skattegrunnlag;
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
  /** Gjeld med pant i boligen delt på boligens markedsverdi. Null uten boligsaldo. */
  belaaningsgrad: number | null;
  /** Sum formuesverdi minus gjeld. Null når en bolig med saldo mangler formuesverdi. */
  skattemessigFormue: number | null;
};

const tommeSummer = (): Record<Kategori, number> =>
  Object.fromEntries(KATEGORIER.map((k) => [k, 0])) as Record<Kategori, number>;

/**
 * Om kontoen skal ha saldo i måneden: den har startet, og den er ikke avsluttet
 * i løpet av måneden eller tidligere.
 */
export function skalHaSaldo(konto: Pick<KontoForUtregning, "fraMaaned" | "avsluttet">, maaned: Maaned): boolean {
  const startet = !konto.fraMaaned || konto.fraMaaned <= maaned;
  const aapen = konto.avsluttet === null || maanedFor(konto.avsluttet) > maaned;
  return startet && aapen;
}

function belaaningsgrad(
  kontoer: readonly KontoForUtregning[],
  saldoer: readonly SaldoForUtregning[],
  markedsverdiBolig: number,
): number | null {
  if (markedsverdiBolig <= 0) return null;
  const medPant = new Set(kontoer.filter((k) => erGjeld(k.kategori) && k.pantIBolig).map((k) => k.id));
  const gjeldMedPant = saldoer.filter((s) => medPant.has(s.kontoId)).reduce((sum, s) => sum + s.belop, 0);
  return gjeldMedPant / markedsverdiBolig;
}

export function beregnMaaned({
  maaned,
  kontoer,
  saldoer,
  skattegrunnlag = tomtSkattegrunnlag,
}: MaanedInput): Maanedsresultat {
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
    belaaningsgrad: belaaningsgrad(kontoer, saldoer, sumPerKategori.bolig),
    skattemessigFormue: skattemessigFormue({ maaned, kontoer, saldoer, skattegrunnlag }),
  };
}
