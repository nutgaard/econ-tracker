"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { knyttBankkonto, kobleFraBankkonto, opprettKontoFraBankkonto } from "@/db/bank";
import { bankadapter } from "@/kilder";
import { autorisasjonsadresse } from "@/kilder/sparebank1";
import { TILSTANDSKAPSEL } from "@/app/api/bank/tilstand";

/**
 * Sender eieren til bankens BankID-innlogging. Oppsettet sjekkes først, fordi
 * banken bare viser en generisk feilside når noe er galt.
 */
export async function kobleTilBankenAction(): Promise<void> {
  await requireUser();
  const adapter = bankadapter(fetch, process.env);
  if (adapter.type === "feil") redirect("/bank?feil=oppsett");
  const tilstand = randomBytes(32).toString("base64url");
  (await cookies()).set(TILSTANDSKAPSEL.navn, tilstand, TILSTANDSKAPSEL.valg);
  redirect(autorisasjonsadresse(adapter.oppsett, tilstand));
}

export async function knyttBankkontoAction(nokkel: string, formData: FormData): Promise<void> {
  await requireUser();
  const kontoId = Number(formData.get("kontoId"));
  if (!Number.isInteger(kontoId)) return;
  await knyttBankkonto(nokkel, kontoId);
  revalidatePath("/", "layout");
}

export async function opprettKontoFraBankkontoAction(nokkel: string): Promise<void> {
  await requireUser();
  await opprettKontoFraBankkonto(nokkel);
  revalidatePath("/", "layout");
}

export async function kobleFraBankkontoAction(nokkel: string): Promise<void> {
  await requireUser();
  await kobleFraBankkonto(nokkel);
  revalidatePath("/", "layout");
}
