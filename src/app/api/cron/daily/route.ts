import { erGyldigCronkall } from "@/auth/cron";
import { banklager, hentBankkoblinger } from "@/db/bank";
import { hentVerdipapirer } from "@/db/fond";
import { lagreKildestatuser } from "@/db/kildestatus";
import { lagreHentedeKurser } from "@/db/kurser";
import { lagreNaastatus } from "@/db/naastatus";
import { lagreUtkast } from "@/db/utkast";
import { bankstatuser } from "@/domain/bank";
import { hentingsperiode, kildestatuser, planleggKurshenting } from "@/domain/kurshenting";
import { hentBanksaldoer, type Bankhentingsresultat } from "@/kilder/bankhenting";
import { kjorKurshenting } from "@/kilder/henting";
import { forrigeMaaned, maanedFor } from "@/domain/maaned";
import { bankadapter, kursadaptere } from "@/kilder";
import { iDag } from "@/lib/tid";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tidsavbrudd per kall, så én treg kilde ikke spiser hele kjøringen. */
const TIDSAVBRUDD_MS = 15_000;

const henter = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIDSAVBRUDD_MS) });

/** Saldoene på bankkontoene. Mangler oppsettet, får bankkontoene feilen i kildestatus. */
async function hentBank(): Promise<Bankhentingsresultat> {
  const adapter = bankadapter(henter, process.env);
  if (adapter.type === "ok") return hentBanksaldoer(adapter.bank, banklager(adapter.nokkel), new Date());
  const koblinger = await hentBankkoblinger();
  return { saldoer: [], statuser: bankstatuser(koblinger.map((k) => k.kontoId), adapter.melding) };
}

/**
 * Daglig jobb fra Vercel Cron (se vercel.json). Henter kurser for et vindu
 * bakover og saldoene på bankkontoene (som nåstatus), og lagrer dem sammen med
 * utfallet per kilde. Deretter lages utkastet til månedsavslutning for forrige måned på nytt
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
  const [kurser, bank] = await Promise.all([kjorKurshenting(kursjobber, periode), hentBank()]);
  const { feil } = kurser;
  await Promise.all([
    lagreHentedeKurser(kurser),
    lagreNaastatus(dato, bank.saldoer),
    lagreKildestatuser([...kildestatuser(kursjobber, feil), ...bank.statuser]),
  ]);
  // Utkastet bygger på det som nettopp ble lagret, så det lages etterpå.
  const utkast = await lagreUtkast(forrigeMaaned(maanedFor(dato)));

  for (const f of feil) {
    console.error(`Henting feilet for ${f.kilde}: ${f.melding}`);
  }
  const bankfeil = bank.statuser.filter((s) => s.melding !== null);
  if (bankfeil.length > 0) console.error(`Henting fra banken feilet: ${bankfeil[0].melding}`);
  return Response.json({
    periode,
    verdipapirkurser: kurser.verdipapirkurser.length,
    indekskurser: kurser.indekskurser.length,
    banksaldoer: bank.saldoer.length,
    feil,
    bankfeil: bankfeil.map((s) => s.melding),
    utkast: {
      maaned: utkast.utkast.maaned,
      sisteVirkedag: utkast.utkast.sisteVirkedag,
      saldoer: utkast.utkast.saldoer.length,
      hull: utkast.hull.length,
    },
  });
}
