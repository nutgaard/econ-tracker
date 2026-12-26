import { erGyldigCronkall } from "@/auth/cron";
import { hentVerdipapirer } from "@/db/fond";
import { lagreHentedeKurser } from "@/db/kurser";
import { hentingsperiode, kjorKurshenting, planleggKurshenting } from "@/domain/kurshenting";
import { kurskilder } from "@/kilder";
import { iDag } from "@/lib/tid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tidsavbrudd per kall, så én treg kilde ikke spiser hele kjøringen. */
const TIDSAVBRUDD_MS = 15_000;

const henter = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIDSAVBRUDD_MS) });

/**
 * Daglig jobb fra Vercel Cron (se vercel.json). Henter kurser for et vindu
 * bakover og lagrer dem. En kilde som feiler logges og blir et hull.
 */
export async function GET(request: Request) {
  if (!erGyldigCronkall(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Ugyldig cron-hemmelighet" }, { status: 401 });
  }

  const periode = hentingsperiode(iDag());
  const jobber = planleggKurshenting({ verdipapirer: await hentVerdipapirer(), ...kurskilder(henter, process.env) });
  const resultat = await kjorKurshenting(jobber, periode);
  await lagreHentedeKurser(resultat);

  for (const feil of resultat.feil) {
    console.error(`Kurshenting feilet for ${feil.kilde}: ${feil.melding}`);
  }
  return Response.json({
    periode,
    verdipapirkurser: resultat.verdipapirkurser.length,
    indekskurser: resultat.indekskurser.length,
    feil: resultat.feil,
  });
}
