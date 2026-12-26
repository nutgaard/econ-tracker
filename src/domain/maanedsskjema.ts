import { erFort, type Hull, type Utkast } from "./utkast";
import type { Maaned } from "./maaned";
import { skalHaSaldo, type KontoForUtregning, type SaldoForUtregning } from "./utregning";

/** Én rad i saldoskjemaet for en måned. */
export type Saldoskjemarad = {
  kontoId: number;
  /** En saldo du har ført eller overstyrt. Den står i feltet. */
  fort: SaldoForUtregning | null;
  /** Hentet eller utregnet saldo, lagret eller fra utkastet. Den gjelder når feltet står tomt. */
  automatisk: SaldoForUtregning | null;
  /** Hvorfor utkastet ikke kunne fylle ut saldoen. */
  hull: Hull | null;
  andel: number | null;
  mangler: boolean;
};

type Input = {
  maaned: Maaned;
  kontoer: readonly KontoForUtregning[];
  /** Saldoene som er lagret i månedsavslutningen. */
  lagrede: readonly SaldoForUtregning[];
  /** Utkastet for en måned som er omme, ellers null. */
  utkast: Utkast | null;
  andelFor: ReadonlyMap<number, number | null>;
  mangler: ReadonlySet<number>;
};

/**
 * Radene i saldoskjemaet. Skjemaet viser alle kontoer som var åpne i måneden,
 * også før startmåneden, så historikk kan føres bakover i tid. En lagret hentet
 * eller utregnet saldo går foran utkastet.
 */
export function saldorader({ maaned, kontoer, lagrede, utkast, andelFor, mangler }: Input): Saldoskjemarad[] {
  const lagret = new Map(lagrede.map((s) => [s.kontoId, s]));
  const automatisk = new Map(
    [...(utkast?.saldoer ?? []), ...lagrede.filter((s) => !erFort(s))].map((s) => [s.kontoId, s]),
  );
  const hull = new Map((utkast?.hull ?? []).map((h) => [h.kontoId, h]));
  return kontoer
    .filter((k) => lagret.has(k.id) || skalHaSaldo({ ...k, fraMaaned: null }, maaned))
    .map((k) => {
      const s = lagret.get(k.id);
      return {
        kontoId: k.id,
        fort: s && erFort(s) ? s : null,
        automatisk: automatisk.get(k.id) ?? null,
        hull: hull.get(k.id) ?? null,
        andel: andelFor.get(k.id) ?? null,
        mangler: mangler.has(k.id),
      };
    });
}
