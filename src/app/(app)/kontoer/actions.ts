"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { avsluttKonto, gjenaapneKonto, oppdaterKontoegenskaper, opprettKonto } from "@/db/kontoer";
import { erKategori } from "@/domain/konto";
import { iDag } from "@/lib/tid";

export async function opprettKontoAction(formData: FormData): Promise<void> {
  await requireUser();
  const navn = String(formData.get("navn") ?? "").trim();
  const kategori = formData.get("kategori");
  if (!navn || !erKategori(kategori)) return;
  await opprettKonto({ navn, kategori });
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
