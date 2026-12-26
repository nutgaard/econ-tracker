import "server-only";
import { medBoligsaldoer, type Bolig, type Indeksverdi } from "@/domain/bolig";
import type { AvslutningForTabell } from "@/domain/formuetabell";
import type { Skattegrunnlag } from "@/domain/skatt";
import type { KontoForUtregning } from "@/domain/utregning";
import { hentBoligprisindekser, hentBoliger } from "./bolig";
import { hentKontoer, tilUtregning, type Konto } from "./kontoer";
import { hentManedsavslutninger } from "./manedsavslutninger";
import { hentSkattegrunnlag } from "./skatt";

export type Formuegrunnlag = {
  kontoer: Konto[];
  kontoerForUtregning: KontoForUtregning[];
  /** Lagrede saldoer, med utregnede boligsaldoer der ingen saldo er ført. */
  avslutninger: AvslutningForTabell[];
  /** Bare de lagrede saldoene. Det er disse skjemaet for en måned viser. */
  lagredeAvslutninger: AvslutningForTabell[];
  skattegrunnlag: Skattegrunnlag;
  boliger: Bolig[];
  indekser: Indeksverdi[];
};

/** Alt formuetabellen og månedssidene trenger, hentet i parallell. */
export async function hentFormuegrunnlag(): Promise<Formuegrunnlag> {
  const [kontoer, lagredeAvslutninger, boliger, indekser, skattegrunnlag] = await Promise.all([
    hentKontoer(),
    hentManedsavslutninger(),
    hentBoliger(),
    hentBoligprisindekser(),
    hentSkattegrunnlag(),
  ]);
  return {
    kontoer,
    kontoerForUtregning: kontoer.map(tilUtregning),
    avslutninger: medBoligsaldoer(lagredeAvslutninger, boliger, indekser),
    lagredeAvslutninger,
    skattegrunnlag,
    boliger,
    indekser,
  };
}
