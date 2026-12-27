import { beforeEach, describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { lesNokkel } from "@/lib/kryptering";
import { brukTestdb, type Testdb } from "@/test/testdb";
import {
  banklager,
  hentBankkontoer,
  hentTilkoblingsutlop,
  knyttBankkonto,
  kobleFraBankkonto,
  opprettKontoFraBankkonto,
} from "./bank";
import { banktilkobling, konto } from "./schema";

const nokkel = lesNokkel(randomBytes(32).toString("base64"));
const lager = banklager(nokkel);

describe("bank i databasen", () => {
  let db: Testdb;
  beforeEach(async () => {
    db = await brukTestdb();
  });

  const brukskonto = { nokkel: "brukskonto", navn: "Brukskonto", saldo: 100, kredittkort: false };
  const kredittkort = { nokkel: "kort", navn: "Kredittkort", saldo: -50, kredittkort: true };

  test("refresh tokenet lagres kryptert og leses tilbake, og et nytt erstatter det gamle", async () => {
    const utloper = new Date("2027-12-01T00:00:00Z");
    await lager.lagreTilkobling({ refreshToken: "fornyelse-1", refreshTokenUtloper: utloper });
    await lager.lagreTilkobling({ refreshToken: "fornyelse-2", refreshTokenUtloper: utloper });

    const rader = await db.select().from(banktilkobling);
    expect(rader).toHaveLength(1);
    expect(rader[0].refreshToken).not.toContain("fornyelse");
    expect(await lager.hentTilkobling()).toEqual({ refreshToken: "fornyelse-2", refreshTokenUtloper: utloper });
    expect(await hentTilkoblingsutlop()).toEqual({ refreshTokenUtloper: utloper });
  });

  test("uten tilkobling gir den null", async () => {
    expect(await lager.hentTilkobling()).toBeNull();
    expect(await hentTilkoblingsutlop()).toBeNull();
  });

  test("en konto i banken kan knyttes til en manuell konto, som får kontotypen bank", async () => {
    await lager.lagreBankkontoer([brukskonto]);
    const [k] = await db.insert(konto).values({ navn: "Brukskonto", kategori: "bankinnskudd" }).returning();

    await knyttBankkonto("brukskonto", k.id);

    expect(await lager.hentKoblinger()).toEqual([{ kontoId: k.id, nokkel: "brukskonto", kategori: "bankinnskudd" }]);
    const [etter] = await db.select().from(konto).where(eq(konto.id, k.id));
    expect(etter.kontotype).toBe("bank");
  });

  test("kredittkortet knyttes ikke til en konto som ikke er gjeld", async () => {
    await lager.lagreBankkontoer([kredittkort]);
    const [k] = await db.insert(konto).values({ navn: "Brukskonto", kategori: "bankinnskudd" }).returning();
    await knyttBankkonto("kort", k.id);
    expect(await lager.hentKoblinger()).toEqual([]);
  });

  test("slett fjerner tilkoblingen", async () => {
    await lager.lagreTilkobling({ refreshToken: "t", refreshTokenUtloper: new Date("2027-01-01T00:00:00Z") });
    await lager.slettTilkobling();
    expect(await hentTilkoblingsutlop()).toBeNull();
  });

  test("en konto som ikke er manuell, knyttes ikke", async () => {
    await lager.lagreBankkontoer([brukskonto]);
    const [k] = await db
      .insert(konto)
      .values({ navn: "Fond", kategori: "finansielle_investeringer", kontotype: "fond" })
      .returning();
    await knyttBankkonto("brukskonto", k.id);
    expect(await lager.hentKoblinger()).toEqual([]);
  });

  test("opprett gir en konto med navnet fra banken, og kredittkortet blir gjeld", async () => {
    await lager.lagreBankkontoer([brukskonto, kredittkort]);
    await opprettKontoFraBankkonto("brukskonto");
    await opprettKontoFraBankkonto("kort");

    const kontoer = await db.select().from(konto);
    expect(kontoer.map((k) => [k.navn, k.kategori, k.kontotype])).toEqual([
      ["Brukskonto", "bankinnskudd", "bank"],
      ["Kredittkort", "gjeld", "bank"],
    ]);
    expect((await lager.hentKoblinger()).map((k) => k.nokkel)).toEqual(["brukskonto", "kort"]);
  });

  test("koble fra gjør kontoen manuell igjen", async () => {
    await lager.lagreBankkontoer([brukskonto]);
    await opprettKontoFraBankkonto("brukskonto");
    await kobleFraBankkonto("brukskonto");

    const [k] = await db.select().from(konto);
    expect(k.kontotype).toBe("manuell");
    expect(await lager.hentKoblinger()).toEqual([]);
    expect((await hentBankkontoer())[0].kontoId).toBeNull();
  });

  test("en ny henting oppdaterer navnet og beholder knytningen", async () => {
    await lager.lagreBankkontoer([brukskonto]);
    await opprettKontoFraBankkonto("brukskonto");
    await lager.lagreBankkontoer([{ ...brukskonto, navn: "Nytt navn" }]);

    const [b] = await hentBankkontoer();
    expect(b.navn).toBe("Nytt navn");
    expect(b.kontoId).not.toBeNull();
  });

  test("en avsluttet konto hentes ikke", async () => {
    await lager.lagreBankkontoer([brukskonto]);
    await opprettKontoFraBankkonto("brukskonto");
    await db.update(konto).set({ avsluttet: "2026-12-01" });
    expect(await lager.hentKoblinger()).toEqual([]);
  });
});
