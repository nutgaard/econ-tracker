"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { lagreSaldoer } from "@/db/manedsavslutninger";
import { lagreUtkast } from "@/db/utkast";
import { erMaaned } from "@/domain/maaned";
import { lesSaldoskjema } from "@/domain/saldoskjema";
import { denneMaaneden } from "@/lib/tid";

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
  // Et tomt felt fjerner saldoen. For en måned som er omme fyller utkastet da
  // inn den hentede eller utregnede saldoen igjen.
  if (maaned < denneMaaneden()) await lagreUtkast(maaned);
  revalidatePath("/", "layout");
  redirect(`/maned/${maaned}?lagret=1`);
}
