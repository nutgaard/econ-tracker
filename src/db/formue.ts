import "server-only";
import { medBoligsaldoer, type Bolig, type Indeksverdi } from "@/domain/bolig";
import { medFondssaldoer, type Fondstransaksjon, type Kurs } from "@/domain/fond";
import type { AvslutningForTabell } from "@/domain/formuetabell";
import type { Skattegrunnlag } from "@/domain/skatt";
import type { KontoForUtregning } from "@/domain/utregning";
import { hentBoligprisindekser, hentBoliger } from "./bolig";
import { hentFondstransaksjoner, hentKurser } from "./fond";
import { hentKontoer, tilUtregning, type Konto } from "./kontoer";
import { hentManedsavslutninger } from "./manedsavslutninger";
import { hentSkattegrunnlag } from "./skatt";

export type Formuegrunnlag = {
  kontoer: Konto[];
  kontoerForUtregning: KontoForUtregning[];
  /** Lagrede saldoer, med utregnede bolig- og fondssaldoer der ingen saldo er ført. */
  avslutninger: AvslutningForTabell[];
  /** Bare de lagrede saldoene. Det er disse skjemaet for en måned viser. */
  lagredeAvslutninger: AvslutningForTabell[];
  skattegrunnlag: Skattegrunnlag;
  boliger: Bolig[];
  indekser: Indeksverdi[];
  fondstransaksjoner: Fondstransaksjon[];
  kurser: Kurs[];
};

/** Alt formuetabellen og månedssidene trenger, hentet i parallell. */
export async function hentFormuegrunnlag(): Promise<Formuegrunnlag> {
  const [kontoer, lagredeAvslutninger, boliger, indekser, skattegrunnlag, fondstransaksjoner, kurser] =
    await Promise.all([
      hentKontoer(),
      hentManedsavslutninger(),
      hentBoliger(),
      hentBoligprisindekser(),
      hentSkattegrunnlag(),
      hentFondstransaksjoner(),
      hentKurser(),
    ]);
  const fondskontoer = kontoer.filter((k) => k.fondskonto).map((k) => k.id);
  return {
    kontoer,
    kontoerForUtregning: kontoer.map(tilUtregning),
    avslutninger: medFondssaldoer(
      medBoligsaldoer(lagredeAvslutninger, boliger, indekser),
      fondskontoer,
      fondstransaksjoner,
      kurser,
    ),
    lagredeAvslutninger,
    skattegrunnlag,
    boliger,
    indekser,
    fondstransaksjoner,
    kurser,
  };
}
