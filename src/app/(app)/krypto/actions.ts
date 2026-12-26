"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { gjorTilKryptokonto, lagreKryptobeholdninger } from "@/db/krypto";
import { lagreIndekskurs } from "@/db/kurser";
import { KRYPTOKILDER, type Kryptokilde } from "@/domain/krypto";
import { lesBtcKurs, lesKryptobeholdning } from "@/domain/kryptoskjema";

const tekst = (formData: FormData, navn: string) => String(formData.get(navn) ?? "").trim();

/** Skjemaene på kryptosiden. Brukes i adressen for å vise hvilke felt som var ugyldige. */
export type Kryptoskjema = "beholdning" | "kurs";

function visFeil(skjema: Kryptoskjema, ugyldige: readonly string[]): never {
  redirect(`/krypto?skjema=${skjema}&ugyldig=${ugyldige.join(",")}`);
}

function ferdig(): never {
  revalidatePath("/", "layout");
  redirect("/krypto");
}

export async function lagreBeholdningAction(formData: FormData): Promise<void> {
  await requireUser();
  const lest = lesKryptobeholdning({
    kontoId: tekst(formData, "kontoId"),
    dato: tekst(formData, "dato"),
    antall: tekst(formData, "antall"),
  });
  if (lest.type === "feil") visFeil("beholdning", lest.ugyldige);
  await lagreKryptobeholdninger([lest.verdi]);
  ferdig();
}

export async function lagreBtcKursAction(formData: FormData): Promise<void> {
  await requireUser();
  const lest = lesBtcKurs({ dato: tekst(formData, "dato"), verdi: tekst(formData, "verdi") });
  if (lest.type === "feil") visFeil("kurs", lest.ugyldige);
  await lagreIndekskurs(lest.verdi);
  ferdig();
}

export async function gjorTilKryptokontoAction(formData: FormData): Promise<void> {
  await requireUser();
  const kontoId = Number(tekst(formData, "kontoId"));
  const kryptokilde = tekst(formData, "kryptokilde") as Kryptokilde;
  if (!Number.isInteger(kontoId) || kontoId <= 0 || !KRYPTOKILDER.includes(kryptokilde)) return;
  await gjorTilKryptokonto(kontoId, kryptokilde);
  ferdig();
}
