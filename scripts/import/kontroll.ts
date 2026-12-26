import { beregnMaaned, type KontoForUtregning, type Maanedsresultat } from "../../src/domain/utregning";
import { inntektsaar, satsFor } from "../../src/domain/skatt";
import type { Kontrolltall, Periode } from "./aarsark";
import type { Importplan, KontoImport, SaldoImport } from "./importplan";

/** Én sum i én kolonne: arkets tall mot appens, og avviket ADR 0002 tillater. */
export type Sjekk = {
  periode: Periode;
  tall: keyof Kontrolltall;
  ark: number;
  app: number | null;
  /** App minus ark som er forventet. Bare skattemessig formue har et avvik: krypto × rabatt. */
  forventetAvvik: number;
  ok: boolean;
};

/** Saldoene er avrundet til øre, så hver saldo kan flytte en sum med en halv øre. */
const OERE_PER_SALDO = 0.005;
const BROKTOLERANSE = 1e-6;

const erKrypto = (k: KontoImport) => k.kryptokilde !== undefined || k.eiendelstype === "krypto";

const maanedFor = (p: Periode) => (p.type === "maaned" ? p.maaned : p.dato.slice(0, 7));

function saldoerFor(plan: Importplan, p: Periode): readonly SaldoImport[] {
  const funnet =
    p.type === "maaned"
      ? plan.manedsavslutninger.find((m) => m.maaned === p.maaned)
      : plan.nastatuser.find((n) => n.dato === p.dato);
  return funnet?.saldoer ?? [];
}

/** Appens svar på hvert av arkets kontrolltall. Gjeld står med minus i arket. */
function appensTall(r: Maanedsresultat): Record<keyof Kontrolltall, number | null> {
  return {
    likvideMidler: r.sumPerKategori.bankinnskudd + r.sumPerKategori.finansielle_investeringer,
    sumEiendeler: r.sumEiendeler,
    sumGjeld: -r.sumGjeld,
    belaaningsgrad: r.belaaningsgrad,
    skattemessigFormue: r.skattemessigFormue,
    nettoformue: r.nettoformue,
  };
}

/**
 * Regner ut hver kolonne på nytt med appens utregningsmodul og sammenligner med
 * arkets summer. Det eneste tillatte avviket er skattemessig formue, som skal
 * være nøyaktig krypto × rabatt høyere fordi krypto ikke har verdsettelsesrabatt.
 * `kryptorabatt` er eiendelstypen med satsen arket brukte på krypto.
 */
export function kontroller(plan: Importplan, kryptorabatt: string): Sjekk[] {
  const id = new Map(plan.kontoer.map((k, i) => [k.navn, i + 1]));
  const kontoer: KontoForUtregning[] = plan.kontoer.map((k, i) => ({
    id: i + 1,
    kategori: k.kategori,
    avsluttet: null,
    pantIBolig: k.pantIBolig,
    eiendelstype: k.eiendelstype,
    kryptokonto: k.kryptokilde !== undefined,
  }));
  const skattegrunnlag = {
    verdsettelsesrabatter: plan.verdsettelsesrabatter,
    formuesverdier: plan.formuesverdier.map((f) => ({ kontoId: id.get(f.konto) ?? 0, aar: f.aar, verdi: f.verdi })),
  };
  const kryptokontoer = new Set(plan.kontoer.filter(erKrypto).map((k) => k.navn));

  return plan.kontrolltall.flatMap(({ periode, tall }) => {
    const maaned = maanedFor(periode);
    const lagrede = saldoerFor(plan, periode);
    const saldoer = lagrede.map((s) => ({ kontoId: id.get(s.konto) ?? 0, belop: s.belop, kilde: "manuell" as const }));
    const app = appensTall(beregnMaaned({ maaned, kontoer, saldoer, skattegrunnlag }));
    const krypto = lagrede.filter((s) => kryptokontoer.has(s.konto)).reduce((sum, s) => sum + s.belop, 0);
    const kryptoavvik = krypto * satsFor(plan.verdsettelsesrabatter, kryptorabatt, inntektsaar(maaned));
    const toleranse = (lagrede.length + 1) * OERE_PER_SALDO + BROKTOLERANSE;

    return (Object.keys(tall) as (keyof Kontrolltall)[]).flatMap((nokkel) => {
      const ark = tall[nokkel];
      if (ark === null) return [];
      const forventetAvvik = nokkel === "skattemessigFormue" ? kryptoavvik : 0;
      const svar = app[nokkel];
      const grense = nokkel === "belaaningsgrad" ? BROKTOLERANSE : toleranse;
      const ok = svar !== null && Math.abs(svar - ark - forventetAvvik) <= grense;
      return [{ periode, tall: nokkel, ark, app: svar, forventetAvvik, ok }];
    });
  });
}
