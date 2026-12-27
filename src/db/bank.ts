import "server-only";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { kategoriForBankkonto, type Bankkobling } from "@/domain/bank";
import type { Banklager } from "@/kilder/bankhenting";
import type { Bankkonto, Banktilkobling } from "@/kilder/sparebank1";
import { dekrypter, krypter, type Nokkel } from "@/lib/kryptering";
import { db } from ".";
import { bankkonto, banktilkobling, konto } from "./schema";

export type LagretBankkonto = typeof bankkonto.$inferSelect;

/** Når refresh tokenet går ut, uten å dekryptere det. Null når banken ikke er koblet til. */
export async function hentTilkoblingsutlop(): Promise<{ refreshTokenUtloper: Date } | null> {
  const [rad] = await db().select({ refreshTokenUtloper: banktilkobling.refreshTokenUtloper }).from(banktilkobling);
  return rad ?? null;
}

async function hentTilkobling(nokkel: Nokkel): Promise<Banktilkobling | null> {
  const [rad] = await db().select().from(banktilkobling);
  return rad ? { refreshToken: dekrypter(rad.refreshToken, nokkel), refreshTokenUtloper: rad.refreshTokenUtloper } : null;
}

async function lagreTilkobling(tilkobling: Banktilkobling, nokkel: Nokkel): Promise<void> {
  const verdier = { refreshToken: krypter(tilkobling.refreshToken, nokkel), refreshTokenUtloper: tilkobling.refreshTokenUtloper };
  await db()
    .insert(banktilkobling)
    .values({ id: 1, ...verdier })
    .onConflictDoUpdate({ target: banktilkobling.id, set: { ...verdier, oppdatert: sql`now()` } });
}

/** Kontoene banken oppga. Navn og type oppdateres, knytningen blir stående. */
async function lagreBankkontoer(konti: readonly Bankkonto[]): Promise<void> {
  if (konti.length === 0) return;
  await db()
    .insert(bankkonto)
    .values(konti.map((k) => ({ nokkel: k.nokkel, navn: k.navn, kredittkort: k.kredittkort })))
    .onConflictDoUpdate({
      target: bankkonto.nokkel,
      set: { navn: sql`excluded.navn`, kredittkort: sql`excluded.kredittkort`, sistSett: sql`now()` },
    });
}

/** De åpne kontoene som er knyttet til en konto i banken. */
export async function hentBankkoblinger(): Promise<Bankkobling[]> {
  const rader = await db()
    .select({ kontoId: konto.id, nokkel: bankkonto.nokkel, kategori: konto.kategori })
    .from(bankkonto)
    .innerJoin(konto, eq(bankkonto.kontoId, konto.id))
    .where(and(isNotNull(bankkonto.kontoId), eq(konto.kontotype, "bank"), isNull(konto.avsluttet)))
    .orderBy(asc(konto.id));
  return rader;
}

/** Lagringen bankflyten bruker. Nøkkelen krypterer og dekrypterer refresh tokenet. */
export function banklager(nokkel: Nokkel): Banklager {
  return {
    hentTilkobling: () => hentTilkobling(nokkel),
    lagreTilkobling: (t) => lagreTilkobling(t, nokkel),
    slettTilkobling: async () => {
      await db().delete(banktilkobling);
    },
    lagreBankkontoer,
    hentKoblinger: hentBankkoblinger,
  };
}

export async function hentBankkontoer(): Promise<LagretBankkonto[]> {
  return db().select().from(bankkonto).orderBy(asc(bankkonto.kredittkort), asc(bankkonto.navn));
}

/**
 * Knytter kontoen i banken til en åpen, manuell konto med samme kategori (se
 * knyttevalg), som får kontotypen bank. Én setning, så begge endres eller
 * ingen. Gjør ingenting om en av dem er knyttet fra før.
 */
export async function knyttBankkonto(nokkel: string, kontoId: number): Promise<void> {
  const [bank] = await db().select().from(bankkonto).where(eq(bankkonto.nokkel, nokkel));
  if (!bank) return;
  await db().execute(sql`
    with k as (
      update ${konto} set kontotype = 'bank'
      where id = ${kontoId} and kontotype = 'manuell' and avsluttet is null
        and kategori = ${kategoriForBankkonto(bank)}
        and not exists (select 1 from ${bankkonto} where konto_id = ${kontoId})
      returning id
    )
    update ${bankkonto} set konto_id = (select id from k)
    where nokkel = ${nokkel} and konto_id is null and exists (select 1 from k)
  `);
}

/** Oppretter en konto med navnet fra banken og knytter den. Kredittkortet blir gjeld. */
export async function opprettKontoFraBankkonto(nokkel: string): Promise<void> {
  const [bank] = await db().select().from(bankkonto).where(eq(bankkonto.nokkel, nokkel));
  if (!bank || bank.kontoId !== null) return;
  await db().execute(sql`
    with ny as (
      insert into ${konto} (navn, kategori, kontotype)
      values (${bank.navn}, ${kategoriForBankkonto(bank)}, 'bank')
      returning id
    )
    update ${bankkonto} set konto_id = (select id from ny) where nokkel = ${nokkel} and konto_id is null
  `);
}

/** Løser knytningen. Kontoen føres manuelt igjen, og saldoene som er hentet, blir stående. */
export async function kobleFraBankkonto(nokkel: string): Promise<void> {
  await db().execute(sql`
    with knyttet as (select konto_id from ${bankkonto} where nokkel = ${nokkel}),
    losnet as (update ${bankkonto} set konto_id = null where nokkel = ${nokkel})
    update ${konto} set kontotype = 'manuell' where id in (select konto_id from knyttet) and kontotype = 'bank'
  `);
}
