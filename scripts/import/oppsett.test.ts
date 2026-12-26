import { describe, expect, test } from "bun:test";
import { lesOppsett } from "./oppsett";

const gyldig = {
  kontoer: {
    Brukskonto: { kategori: "bankinnskudd" },
    Krypto: { kategori: "finansielle_investeringer", eiendelstype: "krypto", kryptokilde: "coinbase" },
    Lån: { kategori: "gjeld", pantIBolig: true },
    Diverse: null,
  },
  rabatter: { Aksjefond: "aksjefond", "Bolig - Primær": null },
  fondskonto: "Brukskonto",
  kryptorabatt: "aksjefond",
} as const;

describe("lesOppsett", () => {
  test("et gyldig oppsett leses, og valgfrie felt får standardverdier", () => {
    expect(lesOppsett(gyldig)).toEqual({ ...gyldig, ekstraRabatter: {}, rettelser: [], fondskontoer: {} });
  });

  test("fondskontoer kobler verdiene i kontokolonnen til kontoer", () => {
    expect(lesOppsett({ ...gyldig, fondskontoer: { BRUK: "Brukskonto" } }).fondskontoer).toEqual({ BRUK: "Brukskonto" });
  });

  test.each([
    { navn: "ukjent kategori", endring: { kontoer: { X: { kategori: "aksjer" } } } },
    { navn: "ukjent kryptokilde", endring: { kontoer: { X: { kategori: "gjeld", kryptokilde: "lommebok" } } } },
    { navn: "fondskontoen finnes ikke", endring: { fondskonto: "Ukjent" } },
    { navn: "fondskontoer peker på ukjent konto", endring: { fondskontoer: { X: "Ukjent" } } },
    { navn: "ekstra rabatt over 1", endring: { ekstraRabatter: { losore: 2 } } },
    { navn: "rettelse uten nytt fond", endring: { rettelser: [{ dato: "2030-01-01", fond: "A" }] } },
  ])("$navn gir feil", ({ endring }) => {
    expect(() => lesOppsett({ ...gyldig, ...endring })).toThrow();
  });
});
