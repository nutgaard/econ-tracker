import { describe, expect, test } from "bun:test";
import {
  bankmeldinger,
  banksaldoer,
  bankstatuser,
  kategoriForBankkonto,
  knyttevalg,
  lesBankoppsett,
  lesCallback,
  tilkoblingsstatus,
} from "./bank";

const env = {
  SB1_CLIENT_ID: "klient-id",
  SB1_CLIENT_SECRET: "klient-hemmelighet",
  SB1_FIN_INST: "fid-eksempel",
  SB1_REDIRECT_URI: "https://tracker.example.com/api/bank/callback",
  BANK_TOKEN_KEY: "nokkel",
};

describe("lesBankoppsett", () => {
  test("leser klienten fra miljøvariablene", () => {
    expect(lesBankoppsett(env)).toEqual({
      type: "ok",
      oppsett: {
        clientId: "klient-id",
        clientSecret: "klient-hemmelighet",
        finInst: "fid-eksempel",
        redirectUri: "https://tracker.example.com/api/bank/callback",
      },
    });
  });

  test("lister variablene som mangler", () => {
    expect(lesBankoppsett({ ...env, SB1_CLIENT_SECRET: "", BANK_TOKEN_KEY: undefined })).toEqual({
      type: "feil",
      feil: ["SB1_CLIENT_SECRET mangler", "BANK_TOKEN_KEY mangler"],
    });
  });

  test("avviser en bankidentifikator som ikke er på formen fid-…", () => {
    expect(lesBankoppsett({ ...env, SB1_FIN_INST: "eksempel" })).toEqual({
      type: "feil",
      feil: ["SB1_FIN_INST må være på formen fid-…"],
    });
  });

  test.each(["http://localhost:3000/api/bank/kallback", "ikke en adresse", "ftp://example.com/api/bank/callback"])(
    "avviser adressen %s, som ikke er callback-stien",
    (adresse) => {
      expect(lesBankoppsett({ ...env, SB1_REDIRECT_URI: adresse })).toEqual({
        type: "feil",
        feil: ["SB1_REDIRECT_URI må være en http(s)-adresse som slutter på /api/bank/callback"],
      });
    },
  );

  test("godtar localhost lokalt", () => {
    expect(lesBankoppsett({ ...env, SB1_REDIRECT_URI: "http://localhost:3000/api/bank/callback" }).type).toBe("ok");
  });
});

describe("tilkoblingsstatus", () => {
  const naa = new Date("2026-12-27T12:00:00Z");

  test("uten lagret token er banken ikke koblet til", () => {
    expect(tilkoblingsstatus(null, naa)).toEqual({ type: "ikke koblet" });
  });

  test("koblet til fram til refresh tokenet går ut", () => {
    const utloper = new Date("2027-12-01T00:00:00Z");
    expect(tilkoblingsstatus({ refreshTokenUtloper: utloper }, naa)).toEqual({ type: "koblet", utloper });
    expect(tilkoblingsstatus({ refreshTokenUtloper: naa }, naa)).toEqual({ type: "utløpt", utloper: naa });
  });
});

describe("kategoriForBankkonto", () => {
  test("kredittkortet er gjeld, resten bankinnskudd", () => {
    expect(kategoriForBankkonto({ kredittkort: true })).toBe("gjeld");
    expect(kategoriForBankkonto({ kredittkort: false })).toBe("bankinnskudd");
  });
});

describe("knyttevalg", () => {
  const kontoer = [
    { id: 1, navn: "Brukskonto", kategori: "bankinnskudd", kontotype: "manuell", avsluttet: null },
    { id: 2, navn: "Gammel konto", kategori: "bankinnskudd", kontotype: "manuell", avsluttet: "2025-01-31" },
    { id: 3, navn: "Kredittkort", kategori: "gjeld", kontotype: "manuell", avsluttet: null },
    { id: 4, navn: "Allerede knyttet", kategori: "bankinnskudd", kontotype: "bank", avsluttet: null },
    { id: 5, navn: "Fond", kategori: "finansielle_investeringer", kontotype: "fond", avsluttet: null },
  ] as const;

  test("åpne, manuelle kontoer med samme kategori som bankkontoen", () => {
    expect(knyttevalg({ kredittkort: false }, kontoer).map((k) => k.id)).toEqual([1]);
    expect(knyttevalg({ kredittkort: true }, kontoer).map((k) => k.id)).toEqual([3]);
  });
});

describe("banksaldoer", () => {
  const koblinger = [
    { kontoId: 1, nokkel: "brukskonto", kategori: "bankinnskudd" },
    { kontoId: 3, nokkel: "kredittkort", kategori: "gjeld" },
    { kontoId: 4, nokkel: "borte", kategori: "bankinnskudd" },
  ] as const;
  const konti = [
    { nokkel: "brukskonto", navn: "Brukskonto", saldo: 1000.5, kredittkort: false },
    { nokkel: "kredittkort", navn: "Kredittkort", saldo: -250, kredittkort: true },
    { nokkel: "ikke-knyttet", navn: "Sparekonto", saldo: 9, kredittkort: false },
  ];

  test("hentet saldo for hver knyttet konto, og gjelden lagres som positivt beløp", () => {
    expect(banksaldoer(koblinger, konti)).toEqual({
      saldoer: [
        { kontoId: 1, belop: 1000.5, kilde: "hentet" },
        { kontoId: 3, belop: 250, kilde: "hentet" },
      ],
      feil: [{ kontoId: 4, melding: "Banken oppga ikke kontoen ved siste henting" }],
    });
  });
});

describe("bankstatuser", () => {
  test("en status per knyttet konto: grunnen om den feilet, ellers null", () => {
    expect(bankstatuser([1, 4], [{ kontoId: 4, melding: "Banken oppga ikke kontoen ved siste henting" }])).toEqual([
      { maal: { kontoId: 1 }, kilde: "SpareBank 1", lenke: "/bank", melding: null },
      { maal: { kontoId: 4 }, kilde: "SpareBank 1", lenke: "/bank", melding: "Banken oppga ikke kontoen ved siste henting" },
    ]);
  });

  test("én melding for alle når hele hentingen feilet", () => {
    expect(bankstatuser([1, 4], "Koble til banken på nytt")).toEqual([
      { maal: { kontoId: 1 }, kilde: "SpareBank 1", lenke: "/bank", melding: "Koble til banken på nytt" },
      { maal: { kontoId: 4 }, kilde: "SpareBank 1", lenke: "/bank", melding: "Koble til banken på nytt" },
    ]);
  });
});

describe("lesCallback", () => {
  const tilstand = "tilstand-1";

  test("gir koden når tilstanden stemmer med den som ble sendt til banken", () => {
    expect(lesCallback({ code: "kode-1", state: tilstand, error: null }, tilstand)).toEqual({ type: "ok", kode: "kode-1", tilstand });
  });

  test("en feil fra banken betyr at innloggingen ble avbrutt", () => {
    expect(lesCallback({ code: null, state: tilstand, error: "access_denied" }, tilstand)).toEqual({
      type: "feil",
      feil: "avbrutt",
    });
  });

  test.each([
    { state: "annen", forventet: tilstand },
    { state: tilstand, forventet: undefined },
    { state: null, forventet: tilstand },
  ])("avviser tilstanden $state når den sendte var $forventet", ({ state, forventet }) => {
    expect(lesCallback({ code: "kode-1", state, error: null }, forventet)).toEqual({ type: "feil", feil: "tilstand" });
  });

  test("avviser et svar uten kode", () => {
    expect(lesCallback({ code: null, state: tilstand, error: null }, tilstand)).toEqual({ type: "feil", feil: "avbrutt" });
  });
});

describe("bankmeldinger", () => {
  test("feilmeldingen per bankkonto, uten andre kilder og uten kontoer som gikk bra", () => {
    const statuser = [
      ...bankstatuser([1], "Koble til banken på nytt"),
      ...bankstatuser([2], []),
      { maal: { kontoId: 3 }, kilde: "Coinbase", lenke: "https://example.com", melding: "Kilden svarte 503" },
    ];
    expect(bankmeldinger(statuser)).toEqual(new Map([[1, "Koble til banken på nytt"]]));
  });
});
