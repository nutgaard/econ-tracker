import type { Beholdningskilde } from "@/kilder/beholdningskilde";
import type { Kryptobeholdning, Kryptokilde } from "./krypto";
import { feilmelding, type Hentefeil } from "./kurshenting";

export type Beholdningsjobb = { maal: { kontoId: number }; kilde: Beholdningskilde };

export type Beholdningshentingsresultat = { beholdninger: Kryptobeholdning[]; feil: Hentefeil[] };

type PlanInput = {
  kryptokontoer: readonly { id: number; kryptokilde: Kryptokilde }[];
  /** Adapteren for hver kryptokilde som hentes automatisk. */
  kilder: Record<Exclude<Kryptokilde, "manuell">, Beholdningskilde>;
};

/** Én jobb per kryptokonto med en automatisk kilde. Manuelle kontoer hentes ikke. */
export function planleggBeholdningshenting({ kryptokontoer, kilder }: PlanInput): Beholdningsjobb[] {
  return kryptokontoer.flatMap(({ id, kryptokilde }) =>
    kryptokilde === "manuell" ? [] : [{ maal: { kontoId: id }, kilde: kilder[kryptokilde] }],
  );
}

/**
 * Henter beholdningene samtidig og daterer dem med dagens dato, siden en
 * beholdning gjelder når den hentes. En kilde som feiler stopper ikke de andre.
 */
export async function kjorBeholdningshenting(
  jobber: readonly Beholdningsjobb[],
  iDag: string,
): Promise<Beholdningshentingsresultat> {
  const utfall = await Promise.allSettled(jobber.map((j) => j.kilde.hent()));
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
