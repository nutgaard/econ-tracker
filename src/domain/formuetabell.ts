import { maanederMellom, type Maaned } from "./maaned";
import type { Skattegrunnlag } from "./skatt";
import {
  beregnMaaned,
  type KontoForUtregning,
  type Maanedsresultat,
  type SaldoForUtregning,
} from "./utregning";

export type AvslutningForTabell = { maaned: Maaned; saldoer: readonly SaldoForUtregning[] };

export type Tabellrad = {
  maaned: Maaned;
  /** Null betyr hull: måneden har ingen månedsavslutning. */
  resultat: Maanedsresultat | null;
};

type Input = {
  kontoer: readonly KontoForUtregning[];
  avslutninger: readonly AvslutningForTabell[];
  /** Siste måned i tabellen. Uten denne slutter tabellen ved siste månedsavslutning. */
  tilOgMed?: Maaned;
  /** Verdsettelsesrabatter og formuesverdier for skattemessig formue. */
  skattegrunnlag?: Skattegrunnlag;
};

/**
 * Én rad per måned fra første månedsavslutning, med hull der månedsavslutning
 * mangler. En konto mangler bare fra startmåneden sin (fraMaaned, se startmaaned).
 */
export function formuetabell({ kontoer, avslutninger, tilOgMed, skattegrunnlag }: Input): Tabellrad[] {
  const maaneder = avslutninger.map((a) => a.maaned).sort();
  if (maaneder.length === 0) return [];
  const siste = tilOgMed && tilOgMed > maaneder[maaneder.length - 1] ? tilOgMed : maaneder[maaneder.length - 1];
  const avslutningFor = new Map(avslutninger.map((a) => [a.maaned, a]));

  return maanederMellom(maaneder[0], siste).map((maaned) => {
    const avslutning = avslutningFor.get(maaned);
    return {
      maaned,
      resultat: avslutning ? beregnMaaned({ maaned, kontoer, saldoer: avslutning.saldoer, skattegrunnlag }) : null,
    };
  });
}
