import type { Beholdningsadapter } from "@/kilder/beholdningsadapter";
import type { Kryptobeholdning, Kryptokilde } from "./krypto";
import { feilmelding, type Hentefeil } from "./kurshenting";

export type Beholdningsjobb = { maal: { kontoId: number }; kilde: Beholdningsadapter };

export type Beholdningshentingsresultat = { beholdninger: Kryptobeholdning[]; feil: Hentefeil[] };

type PlanInput = {
  kryptokontoer: readonly { id: number; kryptokilde: Kryptokilde }[];
  /** Adapteren for hver kryptokilde som hentes automatisk. */
  kilder: Record<Exclude<Kryptokilde, "manuell">, Beholdningsadapter>;
};

/** Én jobb per kryptokonto med en automatisk kilde. Manuelle kontoer hentes ikke. */
export function planleggBeholdningshenting({ kryptokontoer, kilder }: PlanInput): Beholdningsjobb[] {
  return kryptokontoer.flatMap(({ id, kryptokilde }) =>
    kryptokilde === "manuell" ? [] : [{ maal: { kontoId: id }, kilde: kilder[kryptokilde] }],
  );
}

/**
 * Samler utfallet av hver jobb. En hentet beholdning dateres med dagens dato,
 * siden den gjelder når den hentes. `utfall` står i samme rekkefølge som
 * jobbene (se kjorBeholdningshenting).
 */
export function samleBeholdningsresultater(
  jobber: readonly Beholdningsjobb[],
  utfall: readonly PromiseSettledResult<number>[],
  iDag: string,
): Beholdningshentingsresultat {
  return jobber.reduce<Beholdningshentingsresultat>(
    (samlet, { maal, kilde }, i) => {
      const u = utfall[i];
      return u.status === "fulfilled"
        ? {
            ...samlet,
            beholdninger: [...samlet.beholdninger, { kontoId: maal.kontoId, dato: iDag, antall: u.value, kilde: "hentet" }],
          }
        : {
            ...samlet,
            feil: [...samlet.feil, { maal, kilde: kilde.navn, lenke: kilde.lenke, melding: feilmelding(u.reason) }],
          };
    },
    { beholdninger: [], feil: [] },
  );
}
