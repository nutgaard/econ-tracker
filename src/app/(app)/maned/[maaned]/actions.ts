"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/current-user";
import { hentFondstransaksjoner, hentKurser } from "@/db/fond";
import { hentKontoer } from "@/db/kontoer";
import { hentManedsavslutninger, lagreSaldoer } from "@/db/manedsavslutninger";
import { fondssaldo } from "@/domain/fond";
import { erMaaned, type Maaned } from "@/domain/maaned";
import { lesSaldoskjema, type Saldoendring } from "@/domain/saldoskjema";

const FELTPREFIKS = "saldo-";

export async function lagreSaldoerAction(maaned: string, formData: FormData): Promise<void> {
  await requireUser();
  if (!erMaaned(maaned)) return;

  const felt = [...formData.entries()].flatMap(([navn, verdi]) =>
    navn.startsWith(FELTPREFIKS) ? [{ kontoId: Number(navn.slice(FELTPREFIKS.length)), tekst: String(verdi) }] : [],
  );
  const lest = lesSaldoskjema(felt);
  if (lest.type === "feil") redirect(`/maned/${maaned}?ugyldig=${lest.ugyldige.join(",")}`);

  await lagreSaldoer(maaned, [...lest.endringer, ...(await utregnedeFondssaldoer(maaned))]);
  revalidatePath("/", "layout");
  redirect(`/maned/${maaned}?lagret=1`);
}

/** Fondskontoenes saldoer regnet ut fra beholdning × andelskurs, der det går. */
async function utregnedeFondssaldoer(maaned: Maaned): Promise<Saldoendring[]> {
  const [kontoer, avslutninger, transaksjoner, kurser] = await Promise.all([
    hentKontoer(),
    hentManedsavslutninger(),
    hentFondstransaksjoner(),
    hentKurser(),
  ]);
  const lagrede = avslutninger.find((a) => a.maaned === maaned)?.saldoer ?? [];
  return kontoer
    .filter((k) => k.fondskonto)
    .flatMap((k): Saldoendring[] => {
      const lagret = lagrede.find((s) => s.kontoId === k.id) ?? null;
      const saldo = fondssaldo({ maaned, kontoId: k.id, lagret, transaksjoner, kurser });
      return saldo.type === "utregnet" ? [{ kontoId: k.id, type: "lagre", belop: saldo.belop, kilde: "utregnet" }] : [];
    });
}
