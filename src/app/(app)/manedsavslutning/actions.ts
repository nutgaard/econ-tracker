"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { lagreKurs, leggTilFondstransaksjon } from "@/db/fond";
import { lagreKryptobeholdninger } from "@/db/krypto";
import { lagreIndekskurs } from "@/db/kurser";
import { hentManedsavslutninger, lagreSaldoer } from "@/db/manedsavslutninger";
import { lagreNaastatus } from "@/db/naastatus";
import { hentUtkast, lagreUtkast } from "@/db/utkast";
import { lesFondstransaksjon } from "@/domain/fondsskjema";
import { lesGuideskjema, lesOverstyringer, medUtkast, STEG, type Steg } from "@/domain/guide";
import { forrigeMaaned } from "@/domain/maaned";
import type { Saldoendring } from "@/domain/saldoskjema";
import { sisteVirkedag } from "@/domain/virkedag";
import { denneMaaneden, iDag } from "@/lib/tid";
import { ugyldigeParam } from "@/lib/ugyldige";

/** Guiden gjelder alltid forrige måned. */
const guidemaaned = () => forrigeMaaned(denneMaaneden());

const tilSteg = (steg: string, ugyldige: readonly string[] = []): never => {
  const ugyldig = ugyldige.length > 0 ? `&${ugyldigeParam(ugyldige)}` : "";
  redirect(`/manedsavslutning?steg=${STEG.includes(steg as Steg) ? steg : "oppsummering"}${ugyldig}`);
};

const felt = (formData: FormData) => [...formData.entries()].map(([navn, verdi]) => [navn, String(verdi)] as const);

/** Tallene du fører inn, blir også ny nåstatus. */
async function lagreSomNaastatus(endringer: readonly Saldoendring[]) {
  await lagreNaastatus(
    iDag(),
    endringer.flatMap((e) => (e.type === "lagre" ? [{ kontoId: e.kontoId, belop: e.belop, kilde: e.kilde }] : [])),
  );
}

/** Lager utkastet på nytt, så det som er ført, gir saldoer og hullene forsvinner. */
async function oppdaterUtkast(maaned: string) {
  await lagreUtkast(maaned);
  revalidatePath("/", "layout");
}

/** Saldo- og kurssteget: fører saldoer, kurser og beholdninger, og går videre. */
export async function fyllHullAction(steg: string, neste: string, formData: FormData): Promise<void> {
  await requireUser();
  const maaned = guidemaaned();
  const lest = lesGuideskjema(felt(formData), { maaned, sisteVirkedag: sisteVirkedag(maaned) });
  if (lest.type === "feil") tilSteg(steg, lest.ugyldige);
  else {
    const { saldoer, verdipapirkurser, indekskurser, kryptobeholdninger } = lest.verdi;
    if (saldoer.length > 0) await lagreSaldoer(maaned, saldoer);
    await Promise.all([
      ...verdipapirkurser.map(lagreKurs),
      ...indekskurser.map(lagreIndekskurs),
      lagreKryptobeholdninger(kryptobeholdninger),
      lagreSomNaastatus(saldoer),
    ]);
    await oppdaterUtkast(maaned);
    tilSteg(neste);
  }
}

/** Kontrollsteget: overstyrer hentede eller utregnede saldoer, eller fjerner en overstyring. */
export async function overstyrAction(neste: string, formData: FormData): Promise<void> {
  await requireUser();
  const maaned = guidemaaned();
  const [avslutninger, { utkast }] = await Promise.all([hentManedsavslutninger(), hentUtkast(maaned)]);
  const lagrede = avslutninger.find((a) => a.maaned === maaned)?.saldoer ?? [];
  const automatiske = medUtkast(lagrede, utkast.saldoer).filter((s) => s.kilde !== "manuell");
  const lest = lesOverstyringer(felt(formData), automatiske);
  if (lest.type === "feil") tilSteg("kontroll", lest.ugyldige);
  else {
    if (lest.endringer.length > 0) await lagreSaldoer(maaned, lest.endringer);
    await lagreSomNaastatus(lest.endringer);
    await oppdaterUtkast(maaned);
    tilSteg(neste);
  }
}

/** Fører en ny fondstransaksjon fra guiden. Fondssaldoen regnes ut på nytt. */
export async function leggTilTransaksjonAction(formData: FormData): Promise<void> {
  await requireUser();
  const tekst = (navn: string) => String(formData.get(navn) ?? "").trim();
  const lest = lesFondstransaksjon({
    kontoId: tekst("kontoId"),
    verdipapirId: tekst("verdipapirId"),
    dato: tekst("dato"),
    antall: tekst("antall"),
    andelskurs: tekst("andelskurs"),
  });
  if (lest.type === "feil") tilSteg("transaksjoner", lest.ugyldige);
  else {
    await leggTilFondstransaksjon(lest.verdi);
    await oppdaterUtkast(guidemaaned());
    tilSteg("transaksjoner");
  }
}

/** Lagrer månedsavslutningen: utkastet skrives inn, og saldoene du har ført, står urørt. */
export async function lagreManedsavslutningAction(): Promise<void> {
  await requireUser();
  const maaned = guidemaaned();
  await oppdaterUtkast(maaned);
  redirect(`/maned/${maaned}?lagret=1`);
}
