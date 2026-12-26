"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { fjernBoligprisindeks, lagreBolig, lagreBoligprisindeks } from "@/db/bolig";
import { fjernFormuesverdi, lagreFormuesverdi } from "@/db/skatt";
import { lesBelop } from "@/domain/belop";
import { erMaaned } from "@/domain/maaned";
import { lesAar } from "@/domain/skatt";

const positivtTall = (verdi: FormDataEntryValue | null): number | null => {
  const lest = lesBelop(String(verdi ?? ""));
  return lest.type === "belop" && lest.belop > 0 ? lest.belop : null;
};

function ferdig(): never {
  revalidatePath("/", "layout");
  redirect("/bolig");
}

function ugyldig(): never {
  redirect("/bolig?ugyldig=1");
}

export async function lagreBoligAction(kontoId: number, formData: FormData): Promise<void> {
  await requireUser();
  const kjopesum = positivtTall(formData.get("kjopesum"));
  const indeksVedKjop = positivtTall(formData.get("indeksVedKjop"));
  if (kjopesum === null || indeksVedKjop === null) ugyldig();
  await lagreBolig({ kontoId, kjopesum, indeksVedKjop });
  ferdig();
}

export async function lagreFormuesverdiAction(kontoId: number, formData: FormData): Promise<void> {
  await requireUser();
  const aar = lesAar(String(formData.get("aar") ?? ""));
  const verdi = positivtTall(formData.get("verdi"));
  if (aar === null || verdi === null) ugyldig();
  await lagreFormuesverdi(kontoId, aar, verdi);
  ferdig();
}

export async function fjernFormuesverdiAction(kontoId: number, aar: number): Promise<void> {
  await requireUser();
  await fjernFormuesverdi(kontoId, aar);
  ferdig();
}

export async function lagreBoligprisindeksAction(formData: FormData): Promise<void> {
  await requireUser();
  const maaned = String(formData.get("maaned") ?? "");
  const verdi = positivtTall(formData.get("verdi"));
  if (!erMaaned(maaned) || verdi === null) ugyldig();
  await lagreBoligprisindeks(maaned, verdi);
  ferdig();
}

export async function fjernBoligprisindeksAction(maaned: string): Promise<void> {
  await requireUser();
  if (!erMaaned(maaned)) return;
  await fjernBoligprisindeks(maaned);
  ferdig();
}
