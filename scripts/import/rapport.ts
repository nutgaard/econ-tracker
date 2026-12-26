import type { Periode } from "./aarsark";
import type { Importplan } from "./importplan";
import type { Sjekk } from "./kontroll";

const periodetekst = (p: Periode) => (p.type === "maaned" ? p.maaned : `nåstatus ${p.dato}`);

/**
 * Kontrollen som tekstlinjer. Uten `visBelop` står det bare antall og hvilke
 * summer som avviker, så utskriften kan deles uten å vise tallene.
 */
export function kontrollrapport(plan: Importplan, sjekker: readonly Sjekk[], visBelop: boolean): string[] {
  const avvik = sjekker.filter((s) => !s.ok);
  const linje = (s: Sjekk) =>
    visBelop
      ? `  ${periodetekst(s.periode)} ${s.tall}: ark ${s.ark}, app ${s.app}, forventet avvik ${s.forventetAvvik}`
      : `  ${periodetekst(s.periode)} ${s.tall}`;
  return [
    `Kontoer: ${plan.kontoer.length}`,
    `Månedsavslutninger: ${plan.manedsavslutninger.length}, nåstatuser: ${plan.nastatuser.length}`,
    `Saldoer: ${[...plan.manedsavslutninger, ...plan.nastatuser].reduce((n, p) => n + p.saldoer.length, 0)}`,
    `Formuesverdier: ${plan.formuesverdier.length}, verdsettelsesrabatter: ${plan.verdsettelsesrabatter.length}`,
    `Verdipapirer: ${plan.verdipapirer.length}, fondstransaksjoner: ${plan.fondstransaksjoner.length}`,
    `Kontroll: ${sjekker.length - avvik.length} av ${sjekker.length} summer treffer arket` +
      ` (skattemessig formue med avvik krypto × rabatt)`,
    ...(avvik.length > 0 ? ["Avvik:", ...avvik.map(linje)] : []),
  ];
}
