import "server-only";
import type { AvslutningForTabell } from "@/domain/formuetabell";
import type { Skattegrunnlag } from "@/domain/skatt";
import type { KontoForUtregning } from "@/domain/utregning";
import { hentKontoer, tilUtregning, type Konto } from "./kontoer";
import { hentManedsavslutninger } from "./manedsavslutninger";
import { hentSkattegrunnlag } from "./skatt";

export type Formuegrunnlag = {
  kontoer: Konto[];
  kontoerForUtregning: KontoForUtregning[];
  /**
   * De lagrede saldoene per månedsavslutning: ført, hentet og utregnet. Hentede
   * og utregnede saldoer skrives av utkastgeneratoren (ADR 0004), så det som
   * lagres, er det som vises.
   */
  avslutninger: AvslutningForTabell[];
  skattegrunnlag: Skattegrunnlag;
};

/** Alt formuetabellen og månedssidene trenger, hentet i parallell. */
export async function hentFormuegrunnlag(): Promise<Formuegrunnlag> {
  const [kontoer, avslutninger, skattegrunnlag] = await Promise.all([
    hentKontoer(),
    hentManedsavslutninger(),
    hentSkattegrunnlag(),
  ]);
  return { kontoer, kontoerForUtregning: kontoer.map(tilUtregning), avslutninger, skattegrunnlag };
}
