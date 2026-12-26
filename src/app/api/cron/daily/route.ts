import { erGyldigCronkall } from "@/auth/cron";
import { hentVerdipapirer } from "@/db/fond";
import { hentKontoer } from "@/db/kontoer";
import { lagreKryptobeholdninger } from "@/db/krypto";
import { lagreHentedeKurser } from "@/db/kurser";
import { kjorBeholdningshenting, planleggBeholdningshenting } from "@/domain/beholdningshenting";
import { hentingsperiode, kjorKurshenting, planleggKurshenting } from "@/domain/kurshenting";
import { beholdningskilder, kurskilder } from "@/kilder";
import { iDag } from "@/lib/tid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tidsavbrudd per kall, så én treg kilde ikke spiser hele kjøringen. */
const TIDSAVBRUDD_MS = 15_000;

const henter = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIDSAVBRUDD_MS) });

/**
 * Daglig jobb fra Vercel Cron (se vercel.json). Henter kurser for et vindu
 * bakover og dagens kryptobeholdninger, og lagrer dem. En kilde som feiler
 * logges og blir et hull.
 */
export async function GET(request: Request) {
  if (!erGyldigCronkall(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Ugyldig cron-hemmelighet" }, { status: 401 });
  }

  const dato = iDag();
  const periode = hentingsperiode(dato);
  const [verdipapirer, kontoer] = await Promise.all([hentVerdipapirer(), hentKontoer()]);
  const kursjobber = planleggKurshenting({ verdipapirer, ...kurskilder(henter, process.env) });
  const beholdningsjobber = planleggBeholdningshenting({
    kryptokontoer: kontoer.flatMap((k) => (k.kryptokilde && !k.avsluttet ? [{ id: k.id, kryptokilde: k.kryptokilde }] : [])),
    kilder: beholdningskilder(henter, process.env),
  });
  const [kurser, beholdninger] = await Promise.all([
    kjorKurshenting(kursjobber, periode),
    kjorBeholdningshenting(beholdningsjobber, dato),
  ]);
  await Promise.all([lagreHentedeKurser(kurser), lagreKryptobeholdninger(beholdninger.beholdninger)]);

  const feil = [...kurser.feil, ...beholdninger.feil];
  for (const f of feil) {
    console.error(`Henting feilet for ${f.kilde}: ${f.melding}`);
  }
  return Response.json({
    periode,
    verdipapirkurser: kurser.verdipapirkurser.length,
    indekskurser: kurser.indekskurser.length,
    kryptobeholdninger: beholdninger.beholdninger.length,
    feil,
  });
}
