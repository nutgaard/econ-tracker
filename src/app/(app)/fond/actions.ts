"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import {
  gjorTilFondskonto,
  lagreKurs,
  leggTilFondstransaksjon,
  opprettVerdipapir,
  slettFondstransaksjon,
} from "@/db/fond";
import { lesAndelskurs, lesFondstransaksjon } from "@/domain/fondsskjema";

const tekst = (formData: FormData, navn: string) => String(formData.get(navn) ?? "").trim();

/** Skjemaene på fondssiden. Brukes i adressen for å vise hvilke felt som var ugyldige. */
export type Fondsskjema = "transaksjon" | "kurs";

function visFeil(skjema: Fondsskjema, ugyldige: readonly string[]): never {
  redirect(`/fond?skjema=${skjema}&ugyldig=${ugyldige.join(",")}`);
}

function ferdig(): never {
  revalidatePath("/", "layout");
  redirect("/fond");
}

export async function leggTilFondstransaksjonAction(formData: FormData): Promise<void> {
  await requireUser();
  const lest = lesFondstransaksjon({
    kontoId: tekst(formData, "kontoId"),
    verdipapirId: tekst(formData, "verdipapirId"),
    dato: tekst(formData, "dato"),
    antall: tekst(formData, "antall"),
    andelskurs: tekst(formData, "andelskurs"),
  });
  if (lest.type === "feil") visFeil("transaksjon", lest.ugyldige);
  await leggTilFondstransaksjon(lest.verdi);
  ferdig();
}

export async function slettFondstransaksjonAction(id: number): Promise<void> {
  await requireUser();
  await slettFondstransaksjon(id);
  ferdig();
}

export async function opprettVerdipapirAction(formData: FormData): Promise<void> {
  await requireUser();
  const navn = tekst(formData, "navn");
  const identifikator = tekst(formData, "identifikator");
  if (!navn || !identifikator) return;
  await opprettVerdipapir({ navn, identifikator });
  ferdig();
}

export async function lagreAndelskursAction(formData: FormData): Promise<void> {
  await requireUser();
  const lest = lesAndelskurs({
    verdipapirId: tekst(formData, "verdipapirId"),
    dato: tekst(formData, "dato"),
    verdi: tekst(formData, "verdi"),
  });
  if (lest.type === "feil") visFeil("kurs", lest.ugyldige);
  await lagreKurs(lest.verdi);
  ferdig();
}

export async function gjorTilFondskontoAction(formData: FormData): Promise<void> {
  await requireUser();
  const kontoId = Number(tekst(formData, "kontoId"));
  if (!Number.isInteger(kontoId) || kontoId <= 0) return;
  await gjorTilFondskonto(kontoId);
  ferdig();
}
