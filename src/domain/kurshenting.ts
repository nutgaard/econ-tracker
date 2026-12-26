import type { Kurskilde, Kurspunkt, Periode } from "@/kilder/kurskilde";
import type { Kurs } from "./fond";
import { INDEKSER, type Indeks, type Indekskurs } from "./indekskurs";

/** Hva en hentet kurs gjelder: et verdipapir eller en indeks. */
export type Kursmaal = { verdipapirId: number } | { indeks: Indeks };

export type Hentejobb = { maal: Kursmaal; kilde: Kurskilde };

/** Hva en henting gjelder: en kurs eller beholdningen på en konto. */
export type Hentemaal = Kursmaal | { kontoId: number };

/** En kilde som ikke kunne brukes. Blir et hull som kan fylles manuelt. */
export type Hentefeil = { maal: Hentemaal; kilde: string; lenke: string; melding: string };

/**
 * Utfallet av siste henting fra en kilde for ett mål. Lagres, så utkastet kan
 * melde et hull med lenke til kilden og grunnen til at den feilet.
 */
export type Kildestatus = { maal: Hentemaal; kilde: string; lenke: string; melding: string | null };

const sammeMaal = (a: Hentemaal, b: Hentemaal) => maalnokkel(a) === maalnokkel(b);

/** En stabil tekstnøkkel for et mål, f.eks. «verdipapir:3», «indeks:btc-nok» og «konto:5». */
export function maalnokkel(maal: Hentemaal): string {
  if ("verdipapirId" in maal) return `verdipapir:${maal.verdipapirId}`;
  if ("indeks" in maal) return `indeks:${maal.indeks}`;
  return `konto:${maal.kontoId}`;
}

/** Leser en nøkkel fra maalnokkel. Ukjente nøkler gir null. */
export function lesMaalnokkel(nokkel: string): Hentemaal | null {
  const [type, verdi] = nokkel.split(":");
  const id = verdi ? Number(verdi) : NaN;
  if (type === "verdipapir" && Number.isInteger(id)) return { verdipapirId: id };
  if (type === "konto" && Number.isInteger(id)) return { kontoId: id };
  if (type === "indeks" && INDEKSER.includes(verdi as Indeks)) return { indeks: verdi as Indeks };
  return null;
}

/** Status for hver jobb i en kjøring: feilmeldingen om den feilet, ellers null. */
export function kildestatuser(
  jobber: readonly { maal: Hentemaal; kilde: { navn: string; lenke: string } }[],
  feil: readonly Hentefeil[],
): Kildestatus[] {
  return jobber.map(({ maal, kilde }) => ({
    maal,
    kilde: kilde.navn,
    lenke: kilde.lenke,
    melding: feil.find((f) => sammeMaal(f.maal, maal))?.melding ?? null,
  }));
}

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
