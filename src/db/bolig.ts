import "server-only";
import type { Bolig, Indeksverdi } from "@/domain/bolig";
import { indeksverdier } from "@/domain/indekskurs";
import type { Maaned } from "@/domain/maaned";
import { db } from ".";
import { fjernIndekskurser, hentIndekskurser, lagreIndekskurs } from "./kurser";
import { bolig } from "./schema";

export async function hentBoliger(): Promise<Bolig[]> {
  return db().select().from(bolig);
}

/** Fører kjøpesum og indeks ved kjøp. Saldoen regnes ut når kontotypen er bolig. */
export async function lagreBolig(ny: Bolig): Promise<void> {
  await db()
    .insert(bolig)
    .values(ny)
    .onConflictDoUpdate({
      target: bolig.kontoId,
      set: { kjopesum: ny.kjopesum, indeksVedKjop: ny.indeksVedKjop },
    });
}

/** Boligprisindeksen per måned, eldste først. En manuell verdi går foran en hentet. */
export async function hentBoligprisindekser(): Promise<Indeksverdi[]> {
  return indeksverdier(await hentIndekskurser("boligprisindeks"), "boligprisindeks");
}

/** Fører indeksen for en måned manuelt. Den går foran en hentet verdi for samme måned. */
export async function lagreBoligprisindeks(maaned: Maaned, verdi: number): Promise<void> {
  await lagreIndekskurs({ indeks: "boligprisindeks", dato: `${maaned}-01`, verdi, kilde: "manuell" });
}

/** Fjerner indeksen for måneden. En hentet verdi kommer tilbake ved neste henting. */
export async function fjernBoligprisindeks(maaned: Maaned): Promise<void> {
  await fjernIndekskurser("boligprisindeks", `${maaned}-01`);
}
