"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { redirect } from "next/navigation";
import { avsluttKonto, gjenaapneKonto, oppdaterKontoegenskaper, opprettKonto, settKontotype } from "@/db/kontoer";
import { erKategori, type Kategori } from "@/domain/konto";
import { lesKildevalg } from "@/domain/kontotype";
import { ugyldigeParam } from "@/lib/ugyldige";
import { iDag } from "@/lib/tid";

export async function opprettKontoAction(formData: FormData): Promise<void> {
  await requireUser();
  const navn = String(formData.get("navn") ?? "").trim();
  const kategori = formData.get("kategori");
  if (!navn || !erKategori(kategori)) return;
  const oppsett = lesKildevalg(formData.get("kilde"), kategori);
  if (!oppsett) redirect(`/kontoer?${ugyldigeParam(["kilde"])}`);
  await opprettKonto({ navn, kategori, ...oppsett });
  revalidatePath("/", "layout");
}

/** Velger hvordan saldoen på kontoen fylles ut. Valget må passe kategorien. */
export async function settKildeAction(id: number, kategori: Kategori, formData: FormData): Promise<void> {
  await requireUser();
  const oppsett = lesKildevalg(formData.get("kilde"), kategori);
  if (!oppsett) redirect(`/kontoer?${ugyldigeParam(["kilde"])}`);
  await settKontotype(id, oppsett);
  revalidatePath("/", "layout");
}

export async function avsluttKontoAction(id: number): Promise<void> {
  await requireUser();
  await avsluttKonto(id, iDag());
  revalidatePath("/", "layout");
}

export async function gjenaapneKontoAction(id: number): Promise<void> {
  await requireUser();
  await gjenaapneKonto(id);
  revalidatePath("/", "layout");
}

export async function oppdaterKontoegenskaperAction(id: number, formData: FormData): Promise<void> {
  await requireUser();
  const eiendelstype = String(formData.get("eiendelstype") ?? "").trim();
  await oppdaterKontoegenskaper(id, {
    eiendelstype: eiendelstype || null,
    pantIBolig: formData.get("pantIBolig") === "on",
  });
  revalidatePath("/", "layout");
}
