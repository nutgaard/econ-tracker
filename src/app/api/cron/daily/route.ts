import { erGyldigCronkall } from "@/auth/cron";
import { banklager, hentBankkoblinger } from "@/db/bank";
import { hentVerdipapirer } from "@/db/fond";
import { lagreKildestatuser } from "@/db/kildestatus";
import { lagreHentedeKurser } from "@/db/kurser";
import { lagreNaastatus } from "@/db/naastatus";
import { lagreUtkast } from "@/db/utkast";
import { hentingsperiode, kildestatuser, planleggKurshenting } from "@/domain/kurshenting";
import { bankhentingFeilet, hentBanksaldoer, type Bankhentingsresultat } from "@/kilder/bankhenting";
import { kjorKurshenting } from "@/kilder/henting";
import { forrigeMaaned, maanedFor } from "@/domain/maaned";
import { bankadapter, henterMedTidsavbrudd, kursadaptere } from "@/kilder";
import { iDag } from "@/lib/tid";

export const dynamic = "force-dynamic";
// Første henting av transaksjonene tar all historikken og kan ta tid.
export const maxDuration = 300;

const henter = henterMedTidsavbrudd;

/** Saldoene på bankkontoene. Mangler oppsettet, får bankkontoene feilen i kildestatus. */
async function hentBank(): Promise<Bankhentingsresultat> {
  const adapter = bankadapter(henter, process.env);
  if (adapter.type === "ok") return hentBanksaldoer(adapter.bank, banklager(adapter.nokkel), new Date());
  const koblinger = await hentBankkoblinger();
  return bankhentingFeilet(
    koblinger.map((k) => k.kontoId),
    adapter.melding,
  );
}

/**
 * Daglig jobb fra Vercel Cron (se vercel.json). Henter kurser for et vindu
 * bakover, saldoene på bankkontoene (som nåstatus) og de bokførte
 * transaksjonene i banken, og lagrer dem sammen med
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
  const bankfeil = [
    ...(bank.feil ? [bank.feil] : []),
    ...bank.statuser.flatMap((s) => (s.melding && s.melding !== bank.feil ? [s.melding] : [])),
  ];
  for (const melding of bankfeil) console.error(`Henting fra banken feilet: ${melding}`);
  for (const melding of bank.transaksjoner.feil) console.error(melding);
  // Uten beløp: bare hvor mye som ble hentet, så en kjøring kan sjekkes i Vercel-loggen.
  console.log(
    `Daglig jobb: ${kurser.verdipapirkurser.length + kurser.indekskurser.length} kurser, ` +
      `${bank.saldoer.length} banksaldoer (kontoer ${bank.saldoer.map((s) => s.kontoId).join(", ") || "ingen"}), ` +
      `${bank.transaksjoner.antall} transaksjoner, ` +
      `${feil.length + bankfeil.length + bank.transaksjoner.feil.length} feil, ${utkast.hull.length} hull i utkastet`,
  );
  return Response.json({
    periode,
    verdipapirkurser: kurser.verdipapirkurser.length,
    indekskurser: kurser.indekskurser.length,
    banksaldoer: bank.saldoer.length,
    transaksjoner: bank.transaksjoner.antall,
    feil,
    bankfeil,
    transaksjonsfeil: bank.transaksjoner.feil,
    utkast: {
      maaned: utkast.utkast.maaned,
      sisteVirkedag: utkast.utkast.sisteVirkedag,
      saldoer: utkast.utkast.saldoer.length,
      hull: utkast.hull.length,
    },
  });
}
