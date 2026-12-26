import { erGyldigCronkall } from "@/auth/cron";
import { hentVerdipapirer } from "@/db/fond";
import { lagreKildestatuser } from "@/db/kildestatus";
import { lagreHentedeKurser } from "@/db/kurser";
import { lagreUtkast } from "@/db/utkast";
import { hentingsperiode, kildestatuser, planleggKurshenting } from "@/domain/kurshenting";
import { kjorKurshenting } from "@/kilder/henting";
import { forrigeMaaned, maanedFor } from "@/domain/maaned";
import { kursadaptere } from "@/kilder";
import { iDag } from "@/lib/tid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tidsavbrudd per kall, så én treg kilde ikke spiser hele kjøringen. */
const TIDSAVBRUDD_MS = 15_000;

const henter = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIDSAVBRUDD_MS) });

/**
 * Daglig jobb fra Vercel Cron (se vercel.json). Henter kurser for et vindu
 * bakover og lagrer dem sammen med utfallet per kilde. Deretter lages utkastet til månedsavslutning for forrige måned på nytt
 * (ADR 0004). Alt er idempotent, så en kjøring som kommer to ganger eller blir
 * hoppet over, rettes opp av neste. En kilde som feiler, blir et hull.
 */
export async function GET(request: Request) {
  if (!erGyldigCronkall(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Ugyldig cron-hemmelighet" }, { status: 401 });
  }

  const dato = iDag();
  const periode = hentingsperiode(dato);
  const verdipapirer = await hentVerdipapirer();
  const kursjobber = planleggKurshenting({ verdipapirer, ...kursadaptere(henter, process.env) });
  const kurser = await kjorKurshenting(kursjobber, periode);
  const { feil } = kurser;
  await Promise.all([lagreHentedeKurser(kurser), lagreKildestatuser(kildestatuser(kursjobber, feil))]);
  // Utkastet bygger på det som nettopp ble lagret, så det lages etterpå.
  const utkast = await lagreUtkast(forrigeMaaned(maanedFor(dato)));

  for (const f of feil) {
    console.error(`Henting feilet for ${f.kilde}: ${f.melding}`);
  }
  return Response.json({
    periode,
    verdipapirkurser: kurser.verdipapirkurser.length,
    indekskurser: kurser.indekskurser.length,
    feil,
    utkast: {
      maaned: utkast.utkast.maaned,
      sisteVirkedag: utkast.utkast.sisteVirkedag,
      saldoer: utkast.utkast.saldoer.length,
      hull: utkast.hull.length,
    },
  });
}
