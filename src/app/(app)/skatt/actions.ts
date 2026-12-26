"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { fjernVerdsettelsesrabatt, lagreVerdsettelsesrabatt } from "@/db/skatt";
import { lesAar, lesSats } from "@/domain/skatt";

export async function lagreVerdsettelsesrabattAction(formData: FormData): Promise<void> {
  await requireUser();
  const aar = lesAar(String(formData.get("aar") ?? ""));
  const eiendelstype = String(formData.get("eiendelstype") ?? "").trim();
  const sats = lesSats(String(formData.get("sats") ?? ""));
  if (aar === null || !eiendelstype || sats === null) redirect("/skatt?ugyldig=1");
  await lagreVerdsettelsesrabatt(aar, eiendelstype, sats);
  revalidatePath("/", "layout");
  redirect("/skatt");
}

export async function fjernVerdsettelsesrabattAction(aar: number, eiendelstype: string): Promise<void> {
  await requireUser();
  await fjernVerdsettelsesrabatt(aar, eiendelstype);
  revalidatePath("/", "layout");
  redirect("/skatt");
}
