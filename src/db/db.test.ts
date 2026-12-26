import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { brukTestdb, lagTestdb, type Testdb } from "@/test/testdb";
import { leggTilFondstransaksjon, hentFondstransaksjoner } from "./fond";
import { hentLagredeSaldoer, lagreSaldoer, lagreUtkastendringer } from "./manedsavslutninger";
import { konto, saldo, verdipapir } from "./schema";

test("migreringene kjører fra en tom database", async () => {
  const db = await lagTestdb();
  expect(await db.select().from(konto)).toEqual([]);
});

describe("med testdatabase", () => {
  let db: Testdb;
  beforeEach(async () => {
    db = await brukTestdb();
  });

  async function nyKonto(navn: string): Promise<number> {
    const [rad] = await db.insert(konto).values({ navn, kategori: "finansielle_investeringer" }).returning({ id: konto.id });
    return rad.id;
  }

  test("utkastet skriver ikke over en ført eller overstyrt saldo", async () => {
    const fort = await nyKonto("Sparekonto");
    const overstyrt = await nyKonto("Fond");
    const hentet = await nyKonto("Aksjer");
    await lagreSaldoer("2026-01", [
      { kontoId: fort, type: "lagre", belop: 100, kilde: "manuell" },
      { kontoId: overstyrt, type: "lagre", belop: 200, kilde: "utregnet", overstyrt: true },
      { kontoId: hentet, type: "lagre", belop: 300, kilde: "hentet" },
    ]);

    await lagreUtkastendringer("2026-01", {
      lagre: [fort, overstyrt, hentet].map((kontoId) => ({ kontoId, belop: 999, kilde: "utregnet" as const })),
      fjern: [fort, overstyrt],
    });

    const belop = await db.select({ kontoId: saldo.kontoId, belop: saldo.belop }).from(saldo);
    expect(Object.fromEntries(belop.map((s) => [s.kontoId, s.belop]))).toEqual({
      [fort]: 100,
      [overstyrt]: 200,
      [hentet]: 999,
    });
    expect(await hentLagredeSaldoer("2026-01")).toHaveLength(3);
  });

  test("to like fondstransaksjoner kan føres", async () => {
    const kontoId = await nyKonto("Fondskonto");
    const [vp] = await db
      .insert(verdipapir)
      .values({ navn: "Indeksfond", identifikator: "NO0000000001" })
      .returning({ id: verdipapir.id });
    const kjop = { kontoId, verdipapirId: vp.id, dato: "2026-01-15", antall: 10, andelskurs: 100 };

    await leggTilFondstransaksjon(kjop);
    await leggTilFondstransaksjon(kjop);

    const lagrede = await hentFondstransaksjoner();
    expect(lagrede.filter((t) => t.kontoId === kontoId)).toHaveLength(2);
    expect(await db.select().from(konto).where(eq(konto.id, kontoId))).toHaveLength(1);
  });
});
