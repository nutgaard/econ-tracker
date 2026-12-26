import type { Kurskilde, Kurspunkt, Periode } from "@/kilder/kurskilde";
import type { Kurs } from "./fond";
import type { Indeks, Indekskurs } from "./indekskurs";

/** Hva en hentet kurs gjelder: et verdipapir eller en indeks. */
export type Kursmaal = { verdipapirId: number } | { indeks: Indeks };

export type Hentejobb = { maal: Kursmaal; kilde: Kurskilde };

/** Hva en henting gjelder: en kurs eller beholdningen på en konto. */
export type Hentemaal = Kursmaal | { kontoId: number };

/** En kilde som ikke kunne brukes. Blir et hull som kan fylles manuelt. */
export type Hentefeil = { maal: Hentemaal; kilde: string; lenke: string; melding: string };

export type Kurshentingsresultat = {
  verdipapirkurser: Kurs[];
  indekskurser: Indekskurs[];
  feil: Hentefeil[];
};

/**
 * Andelskurser kommer 1–2 virkedager etter, og Vercel Cron kan hoppe over en
 * kjøring. Hver kjøring henter derfor et vindu bakover, og lagringen er idempotent.
 */
export const HENTEVINDU_DAGER = 14;

export function hentingsperiode(iDag: string, dager = HENTEVINDU_DAGER): Periode {
  const fra = new Date(`${iDag}T00:00:00Z`);
  fra.setUTCDate(fra.getUTCDate() - dager);
  return { fra: fra.toISOString().slice(0, 10), til: iDag };
}

type PlanInput = {
  verdipapirer: readonly { id: number; identifikator: string }[];
  /** Adapteren for andelskursen til et verdipapir, ut fra identifikatoren. */
  andelskurs: (identifikator: string) => Kurskilde;
  indekser: Record<Indeks, Kurskilde>;
};

/** Én jobb per verdipapir og én per indeks. */
export function planleggKurshenting({ verdipapirer, andelskurs, indekser }: PlanInput): Hentejobb[] {
  return [
    ...verdipapirer.map((v) => ({ maal: { verdipapirId: v.id }, kilde: andelskurs(v.identifikator) })),
    ...(Object.entries(indekser) as [Indeks, Kurskilde][]).map(([indeks, kilde]) => ({ maal: { indeks }, kilde })),
  ];
}

export const feilmelding = (grunn: unknown) => (grunn instanceof Error ? grunn.message : String(grunn));

/** Samler utfallet av hver jobb til kurser som skal lagres og feil som skal logges. */
export function samleKursresultater(
  jobber: readonly Hentejobb[],
  utfall: readonly PromiseSettledResult<Kurspunkt[]>[],
): Kurshentingsresultat {
  return jobber.reduce<Kurshentingsresultat>(
    (samlet, { maal, kilde }, i) => {
      const u = utfall[i];
      if (u.status === "rejected") {
        const feil = { maal, kilde: kilde.navn, lenke: kilde.lenke, melding: feilmelding(u.reason) };
        return { ...samlet, feil: [...samlet.feil, feil] };
      }
      const hentet = u.value.map((k) => ({ ...k, kilde: "hentet" as const }));
      return "indeks" in maal
        ? { ...samlet, indekskurser: [...samlet.indekskurser, ...hentet.map((k) => ({ indeks: maal.indeks, ...k }))] }
        : {
            ...samlet,
            verdipapirkurser: [
              ...samlet.verdipapirkurser,
              ...hentet.map((k) => ({ verdipapirId: maal.verdipapirId, ...k })),
            ],
          };
    },
    { verdipapirkurser: [], indekskurser: [], feil: [] },
  );
}

/** Kjører alle jobbene samtidig. En kilde som feiler stopper ikke de andre. */
export async function kjorKurshenting(jobber: readonly Hentejobb[], periode: Periode): Promise<Kurshentingsresultat> {
  const utfall = await Promise.allSettled(jobber.map((j) => j.kilde.hent(periode)));
  return samleKursresultater(jobber, utfall);
}
