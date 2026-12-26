"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { hentLagredeSaldoer, lagreSaldoer } from "@/db/manedsavslutninger";
import { lagreUtkast } from "@/db/utkast";
import { erMaaned } from "@/domain/maaned";
import { lesSaldoskjema } from "@/domain/saldoskjema";
import { erFort } from "@/domain/utkast";
import { denneMaaneden } from "@/lib/tid";
import { ugyldigeParam } from "@/lib/ugyldige";

export async function lagreSaldoerAction(maaned: string, formData: FormData): Promise<void> {
  await requireUser();
  if (!erMaaned(maaned)) return;

  const felt = [...formData.entries()].map(([navn, verdi]) => [navn, String(verdi)] as const);
  const forte = new Set((await hentLagredeSaldoer(maaned)).filter(erFort).map((s) => s.kontoId));
  const lest = lesSaldoskjema(felt, forte);
  if (lest.type === "feil") redirect(`/maned/${maaned}?${ugyldigeParam(lest.ugyldige)}`);

  await lagreSaldoer(maaned, lest.endringer);
  // Et tomt felt fjerner bare en ført saldo. For en måned som er omme fyller
  // utkastet da inn den hentede eller utregnede saldoen igjen.
  if (maaned < denneMaaneden()) await lagreUtkast(maaned);
  revalidatePath("/", "layout");
  redirect(`/maned/${maaned}?lagret=1`);
}
