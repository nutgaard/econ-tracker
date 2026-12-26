import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Kategori } from "@/domain/konto";
import type { KontoForUtkast } from "@/domain/utkast";
import type { KontoForUtregning } from "@/domain/utregning";
import { db } from ".";
import { konto } from "./schema";

export type Konto = typeof konto.$inferSelect;

export async function hentKontoer(): Promise<Konto[]> {
  return db().select().from(konto).orderBy(asc(konto.kategori), asc(konto.navn));
}

export async function opprettKonto(ny: { navn: string; kategori: Kategori }): Promise<void> {
  await db().insert(konto).values(ny);
}

/** Avslutter kontoen fra datoen («ÅÅÅÅ-MM-DD»). Saldoene blir liggende. */
export async function avsluttKonto(id: number, dato: string): Promise<void> {
  await db().update(konto).set({ avsluttet: dato }).where(eq(konto.id, id));
}

export async function gjenaapneKonto(id: number): Promise<void> {
  await db().update(konto).set({ avsluttet: null }).where(eq(konto.id, id));
}

/** Eiendelstype for verdsettelsesrabatt og om gjelden har pant i boligen. */
export async function oppdaterKontoegenskaper(
  id: number,
  egenskaper: { eiendelstype: string | null; pantIBolig: boolean },
): Promise<void> {
  await db().update(konto).set(egenskaper).where(eq(konto.id, id));
}

/** Kontoen slik utregningsmodulen trenger den. Kontoen gjelder fra måneden den ble opprettet. */
export function tilUtregning(k: Konto): KontoForUtregning {
  return {
    id: k.id,
    kategori: k.kategori,
    avsluttet: k.avsluttet,
    fraMaaned: k.opprettet.toISOString().slice(0, 7),
    pantIBolig: k.pantIBolig,
    eiendelstype: k.eiendelstype,
    kryptokonto: k.kryptokilde !== null,
  };
}

/** Kontoen slik utkastgeneratoren trenger den. */
export function tilUtkast(k: Konto): KontoForUtkast {
  return {
    id: k.id,
    kategori: k.kategori,
    avsluttet: k.avsluttet,
    fondskonto: k.fondskonto,
    kryptokonto: k.kryptokilde !== null,
  };
}
