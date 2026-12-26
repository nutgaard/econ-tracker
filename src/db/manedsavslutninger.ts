import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Saldoendring } from "@/domain/saldoskjema";
import type { Maaned } from "@/domain/maaned";
import type { AvslutningForTabell } from "@/domain/formuetabell";
import { db } from ".";
import { manedsavslutning, saldo } from "./schema";

/** Alle månedsavslutninger med saldoene sine, eldste først. */
export async function hentManedsavslutninger(): Promise<AvslutningForTabell[]> {
  const rader = await db()
    .select({
      maaned: manedsavslutning.maned,
      kontoId: saldo.kontoId,
      belop: saldo.belop,
      kilde: saldo.kilde,
    })
    .from(manedsavslutning)
    .leftJoin(saldo, eq(saldo.manedsavslutningId, manedsavslutning.id))
    .orderBy(asc(manedsavslutning.maned));

  const maaneder = [...new Set(rader.map((r) => r.maaned))];
  return maaneder.map((maaned) => ({
    maaned,
    saldoer: rader.flatMap((r) =>
      r.maaned !== maaned || r.kontoId === null || r.belop === null || r.kilde === null
        ? []
        : [{ kontoId: r.kontoId, belop: r.belop, kilde: r.kilde }],
    ),
  }));
}

/** Lager månedsavslutningen om den ikke finnes, og returnerer id-en. */
async function sikreManedsavslutning(maaned: Maaned): Promise<number> {
  const [rad] = await db()
    .insert(manedsavslutning)
    .values({ maned: maaned })
    .onConflictDoUpdate({ target: manedsavslutning.maned, set: { maned: maaned } })
    .returning({ id: manedsavslutning.id });
  return rad.id;
}

/** Fører, retter og fjerner saldoer i en månedsavslutning. */
export async function lagreSaldoer(maaned: Maaned, endringer: readonly Saldoendring[]): Promise<void> {
  const manedsavslutningId = await sikreManedsavslutning(maaned);
  const lagres = endringer.flatMap((e) => (e.type === "lagre" ? [e] : []));
  const fjernes = endringer.flatMap((e) => (e.type === "fjern" ? [e.kontoId] : []));

  if (lagres.length > 0) {
    await db()
      .insert(saldo)
      .values(lagres.map((e) => ({ kontoId: e.kontoId, manedsavslutningId, belop: e.belop, kilde: e.kilde })))
      .onConflictDoUpdate({
        target: [saldo.kontoId, saldo.manedsavslutningId],
        set: {
          belop: sql`excluded.belop`,
          kilde: sql`excluded.kilde`,
          overstyrt: false,
          oppdatert: sql`now()`,
        },
      });
  }
  if (fjernes.length > 0) {
    await db()
      .delete(saldo)
      .where(
        and(
          eq(saldo.manedsavslutningId, manedsavslutningId),
          inArray(saldo.kontoId, fjernes),
        ),
      );
  }
}
