import { describe, expect, test } from "bun:test";
import type { Bankkobling } from "@/domain/bank";
import { hentBanksaldoer, kobleTilBanken, type Banklager } from "./bankhenting";
import {
  fornyelseMedNyttRefreshToken,
  fornyelseUtenRefreshToken,
  kontosvar,
  tokensvar,
  transaksjonssvar,
  ugyldigGrant,
} from "./opptak/sparebank1";
import type { Transaksjon } from "@/domain/transaksjon";
import { sparebank1, type Bankkonto, type Banktilkobling } from "./sparebank1";

const naa = new Date("2026-12-27T05:00:00Z");
const oppsett = { clientId: "id", clientSecret: "hemmelighet", redirectUri: "https://tracker.example.com/api/bank/callback" };

type Opptak = { svar: unknown; status?: number };

/** Svarer tokenkall, kontokall og transaksjonskall med hvert sitt opptak. */
function bank(
  token: Opptak,
  konti: Opptak = { svar: kontosvar },
  transaksjoner: (url: URL) => Opptak = () => ({ svar: { transactions: [] } }),
) {
  const kall: string[] = [];
  const henter = async (url: string) => {
    kall.push(url);
    const { svar, status } = url.includes("/oauth/token")
      ? token
      : url.includes("/transactions")
        ? transaksjoner(new URL(url))
        : konti;
    return new Response(JSON.stringify(svar), { status: status ?? 200 });
  };
  return { kall, bank: sparebank1(oppsett, henter) };
}

type LagredeTransaksjoner = { bankkonto: string; transaksjoner: readonly Transaksjon[]; historikk: boolean };

function lager(tilkobling: Banktilkobling | null, koblinger: Bankkobling[] = [], historikkHentet: string[] = []) {
  const hentet = new Set(historikkHentet);
  const lagret = {
    tilkoblinger: [] as Banktilkobling[],
    bankkontoer: [] as Bankkonto[][],
    slettet: false,
    historikkGlemt: false,
    transaksjoner: [] as LagredeTransaksjoner[],
  };
  const l: Banklager = {
    hentTilkobling: async () => tilkobling,
    lagreTilkobling: async (t) => {
      lagret.tilkoblinger.push(t);
    },
    slettTilkobling: async () => {
      lagret.slettet = true;
    },
    lagreBankkontoer: async (k) => {
      lagret.bankkontoer.push(k);
    },
    hentKoblinger: async () => koblinger,
    glemHistorikk: async () => {
      lagret.historikkGlemt = true;
      hentet.clear();
    },
    hentHistorikkHentet: async () => new Set(hentet),
    lagreTransaksjoner: async (bankkonto, transaksjoner, { historikk }) => {
      lagret.transaksjoner.push({ bankkonto, transaksjoner, historikk });
      if (historikk) hentet.add(bankkonto);
    },
  };
  return { lagret, lager: l };
}

const tilkobling = { refreshToken: "fornyelse-1", refreshTokenUtloper: new Date("2027-06-01T00:00:00Z") };
const koblinger: Bankkobling[] = [
  { kontoId: 1, nokkel: "nokkel-brukskonto", kategori: "bankinnskudd" },
  { kontoId: 3, nokkel: "nokkel-kredittkort", kategori: "gjeld" },
];

describe("kobleTilBanken", () => {
  test("lagrer refresh tokenet med utløpet og kontoene i banken", async () => {
    const { bank: b } = bank({ svar: tokensvar });
    const { lager: l, lagret } = lager(null);
    expect(await kobleTilBanken({ kode: "kode-1", tilstand: "tilstand-1" }, b, l, naa)).toEqual([]);
    expect(lagret.tilkoblinger).toEqual([
      { refreshToken: "fornyelse-1", refreshTokenUtloper: new Date(naa.getTime() + 31_535_999_000) },
    ]);
    expect(lagret.bankkontoer[0].map((k) => k.nokkel)).toEqual([
      "nokkel-brukskonto",
      "nokkel-sparekonto",
      "nokkel-kredittkort",
    ]);
  });

  test("en feil når kontoene hentes, gir grunnen, men koblingen er lagret", async () => {
    const { bank: b } = bank({ svar: tokensvar }, { svar: {}, status: 429 });
    const { lager: l, lagret } = lager(null);
    expect(await kobleTilBanken({ kode: "kode-1", tilstand: "tilstand-1" }, b, l, naa)).toEqual([
      "Banken avviste kallet: for mange kall (429)",
    ]);
    expect(lagret.tilkoblinger).toHaveLength(1);
  });

  test("kaster når banken ikke ga et refresh token", async () => {
    const { bank: b } = bank({ svar: fornyelseUtenRefreshToken });
    const { lager: l, lagret } = lager(null);
    await expect(kobleTilBanken({ kode: "kode-1", tilstand: "tilstand-1" }, b, l, naa)).rejects.toThrow(/refresh token/);
    expect(lagret.tilkoblinger).toEqual([]);
  });
});

describe("hentBanksaldoer", () => {
  test("fornyer, lagrer det nye refresh tokenet og gir saldoene med status", async () => {
    const { bank: b } = bank({ svar: fornyelseMedNyttRefreshToken });
    const { lager: l, lagret } = lager(tilkobling, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(lagret.tilkoblinger).toEqual([
      { refreshToken: "fornyelse-2", refreshTokenUtloper: new Date(naa.getTime() + 31_000_000_000) },
    ]);
    expect(lagret.bankkontoer).toHaveLength(1);
    expect(resultat.saldoer).toEqual([
      { kontoId: 1, belop: 12345.67, kilde: "hentet" },
      { kontoId: 3, belop: 2500.5, kilde: "hentet" },
    ]);
    expect(resultat.statuser.map((s) => s.melding)).toEqual([null, null]);
  });

  test("uten nytt refresh token beholdes det gamle", async () => {
    const { bank: b } = bank({ svar: fornyelseUtenRefreshToken });
    const { lager: l, lagret } = lager(tilkobling, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(lagret.tilkoblinger).toEqual([]);
    expect(resultat.saldoer).toHaveLength(2);
  });

  test("et ugyldig token gir en tydelig feil i status for hver bankkonto, og tilgangen slettes", async () => {
    const { bank: b } = bank({ svar: ugyldigGrant, status: 400 });
    const { lager: l, lagret } = lager(tilkobling, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(resultat.saldoer).toEqual([]);
    expect(resultat.statuser.map((s) => s.melding)).toEqual([
      "Banken godtar ikke tilgangen. Koble til banken på nytt.",
      "Banken godtar ikke tilgangen. Koble til banken på nytt.",
    ]);
    expect(lagret.slettet).toBe(true);
  });

  test("et ugyldig token uten knyttede kontoer gir likevel en feil", async () => {
    const { bank: b } = bank({ svar: ugyldigGrant, status: 400 });
    const { lager: l } = lager(tilkobling);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(resultat.statuser).toEqual([]);
    expect(resultat.feil).toMatch(/Koble til banken på nytt/);
  });

  test("et utløpt refresh token gir feil uten å kalle banken", async () => {
    const { bank: b, kall } = bank({ svar: fornyelseMedNyttRefreshToken });
    const { lager: l } = lager({ ...tilkobling, refreshTokenUtloper: new Date("2026-12-01T00:00:00Z") }, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(kall).toEqual([]);
    expect(resultat.statuser[0].melding).toMatch(/utløpt.*BankID/);
  });

  test("bankkontoer uten tilkobling får feil i status", async () => {
    const { bank: b, kall } = bank({ svar: fornyelseMedNyttRefreshToken });
    const { lager: l } = lager(null, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(kall).toEqual([]);
    expect(resultat.statuser[0].melding).toMatch(/ikke koblet til/);
  });

  test("et token som ikke kan dekrypteres, gir feil i status i stedet for å stoppe jobben", async () => {
    const { bank: b, kall } = bank({ svar: fornyelseMedNyttRefreshToken });
    const { lager: l } = lager(tilkobling, koblinger);
    l.hentTilkobling = async () => {
      throw new Error("Unsupported state or unable to authenticate data");
    };
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(kall).toEqual([]);
    expect(resultat.feil).toMatch(/BANK_TOKEN_KEY/);
    expect(resultat.statuser).toHaveLength(2);
  });

  test("uten tilkobling og uten bankkontoer gjøres ingenting", async () => {
    const { bank: b, kall } = bank({ svar: fornyelseMedNyttRefreshToken });
    const { lager: l } = lager(null);
    expect(await hentBanksaldoer(b, l, naa)).toEqual({
      saldoer: [],
      statuser: [],
      feil: null,
      transaksjoner: { antall: 0, feil: [] },
    });
    expect(kall).toEqual([]);
  });

  test("en feil fra kontokallet etter fornyelsen beholder det nye refresh tokenet", async () => {
    const { bank: b } = bank({ svar: fornyelseMedNyttRefreshToken }, { svar: {}, status: 503 });
    const { lager: l, lagret } = lager(tilkobling, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);
    expect(lagret.tilkoblinger).toHaveLength(1);
    expect(lagret.slettet).toBe(false);
    expect(resultat.statuser[0].melding).toBe("Banken svarte 503");
  });
});

/** Transaksjonsopptaket på brukskontoen, ingen transaksjoner på de andre. */
const brukskontoensTransaksjoner = (url: URL): Opptak =>
  url.searchParams.get("accountKey") === "nokkel-brukskonto" ? { svar: transaksjonssvar } : { svar: { transactions: [] } };

describe("transaksjoner", () => {
  test("etter innloggingen glemmes historikken, og all historikken hentes for hver konto i banken", async () => {
    const { bank: b, kall } = bank({ svar: tokensvar }, { svar: kontosvar }, brukskontoensTransaksjoner);
    const { lager: l, lagret } = lager(null, [], ["nokkel-brukskonto"]);
    await kobleTilBanken({ kode: "kode-1", tilstand: "tilstand-1" }, b, l, naa);

    expect(lagret.historikkGlemt).toBe(true);
    const transaksjonskall = kall.filter((u) => u.includes("/transactions")).map((u) => new URL(u).searchParams);
    expect(transaksjonskall.map((p) => [p.get("accountKey"), p.get("fromDate"), p.get("toDate")])).toEqual([
      ["nokkel-brukskonto", "2021-12-27", "2026-12-27"],
      ["nokkel-sparekonto", "2021-12-27", "2026-12-27"],
      ["nokkel-kredittkort", "2021-12-27", "2026-12-27"],
    ]);
    const brukskonto = lagret.transaksjoner.find((t) => t.bankkonto === "nokkel-brukskonto");
    expect(brukskonto?.historikk).toBe(true);
    // Den reserverte er ikke med.
    expect(brukskonto?.transaksjoner.map((t) => t.belop)).toEqual([-45, 30000, -1000]);
    expect(brukskonto?.transaksjoner.every((t) => t.nokkel.length > 0)).toBe(true);
  });

  test("den daglige jobben henter et vindu bakover for kontoer med historikk, og all historikk for de andre", async () => {
    const { bank: b, kall } = bank({ svar: fornyelseMedNyttRefreshToken }, { svar: kontosvar }, brukskontoensTransaksjoner);
    const { lager: l, lagret } = lager(tilkobling, koblinger, ["nokkel-brukskonto", "nokkel-sparekonto"]);
    const resultat = await hentBanksaldoer(b, l, naa);

    const fra = kall.filter((u) => u.includes("/transactions")).map((u) => new URL(u).searchParams.get("fromDate"));
    expect(fra).toEqual(["2026-11-27", "2026-11-27", "2021-12-27"]);
    expect(lagret.transaksjoner.map((t) => [t.bankkonto, t.historikk])).toEqual([
      ["nokkel-brukskonto", false],
      ["nokkel-sparekonto", false],
      ["nokkel-kredittkort", true],
    ]);
    expect(resultat.transaksjoner).toEqual({ antall: 3, feil: [] });
    expect(resultat.saldoer).toHaveLength(2);
  });

  test("en konto der transaksjonene ikke kan hentes, gir en feil uten å stoppe de andre eller saldoene", async () => {
    const { bank: b } = bank({ svar: fornyelseUtenRefreshToken }, { svar: kontosvar }, (url) =>
      url.searchParams.get("accountKey") === "nokkel-sparekonto" ? { svar: {}, status: 503 } : brukskontoensTransaksjoner(url),
    );
    const { lager: l, lagret } = lager(tilkobling, koblinger);
    const resultat = await hentBanksaldoer(b, l, naa);

    expect(resultat.transaksjoner).toEqual({
      antall: 3,
      feil: ["Transaksjonene på Sparekonto kunne ikke hentes: Banken svarte 503"],
    });
    expect(lagret.transaksjoner.map((t) => t.bankkonto)).toEqual(["nokkel-brukskonto", "nokkel-kredittkort"]);
    expect(resultat.saldoer).toHaveLength(2);
    expect(resultat.statuser.map((s) => s.melding)).toEqual([null, null]);
  });
});
