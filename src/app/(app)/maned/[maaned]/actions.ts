"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { lagreSaldoer } from "@/db/manedsavslutninger";
import { erMaaned } from "@/domain/maaned";
import { lesSaldoskjema } from "@/domain/saldoskjema";

const FELTPREFIKS = "saldo-";

export async function lagreSaldoerAction(maaned: string, formData: FormData): Promise<void> {
  await requireUser();
  if (!erMaaned(maaned)) return;

  const felt = [...formData.entries()].flatMap(([navn, verdi]) =>
    navn.startsWith(FELTPREFIKS) ? [{ kontoId: Number(navn.slice(FELTPREFIKS.length)), tekst: String(verdi) }] : [],
  );
  const lest = lesSaldoskjema(felt);
  if (lest.type === "feil") redirect(`/maned/${maaned}?ugyldig=${lest.ugyldige.join(",")}`);

  await lagreSaldoer(maaned, lest.endringer);
  revalidatePath("/", "layout");
  redirect(`/maned/${maaned}?lagret=1`);
}
