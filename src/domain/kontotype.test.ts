import { describe, expect, test } from "bun:test";
import { erKryptokonto, fraKildevalg, kildeFor, kildevalgFor, lesKildevalg, tilKildevalg } from "./kontotype";

describe("kildeFor", () => {
  test.each([
    { kontotype: "manuell", forventet: "manuell" },
    { kontotype: "fond", forventet: "utregnet" },
    { kontotype: "krypto", forventet: "utregnet" },
    { kontotype: "bolig", forventet: "utregnet" },
  ] as const)("$kontotype gir kilde $forventet", ({ kontotype, forventet }) => {
    expect(kildeFor(kontotype)).toBe(forventet);
  });
});

describe("kildevalgFor", () => {
  test("bare finansielle investeringer kan være fond eller krypto", () => {
    expect(kildevalgFor("finansielle_investeringer")).toEqual(["manuell", "fond", "krypto-coinbase", "krypto-manuell"]);
  });

  test("en bolig kan regnes ut fra boligprisindeksen", () => {
    expect(kildevalgFor("bolig")).toEqual(["manuell", "bolig"]);
  });

  test.each(["bankinnskudd", "losore", "gjeld"] as const)("%s føres manuelt", (kategori) => {
    expect(kildevalgFor(kategori)).toEqual(["manuell"]);
  });
});

describe("kildevalg fram og tilbake", () => {
  test.each([
    { valg: "manuell", konto: { kontotype: "manuell", kryptokilde: null } },
    { valg: "fond", konto: { kontotype: "fond", kryptokilde: null } },
    { valg: "bolig", konto: { kontotype: "bolig", kryptokilde: null } },
    { valg: "krypto-coinbase", konto: { kontotype: "krypto", kryptokilde: "coinbase" } },
    { valg: "krypto-manuell", konto: { kontotype: "krypto", kryptokilde: "manuell" } },
  ] as const)("$valg", ({ valg, konto }) => {
    expect(fraKildevalg(valg)).toEqual(konto);
    expect(tilKildevalg(konto)).toBe(valg);
  });
});

describe("lesKildevalg", () => {
  test("godtar et valg kategorien tillater", () => {
    expect(lesKildevalg("fond", "finansielle_investeringer")).toEqual({ kontotype: "fond", kryptokilde: null });
  });

  test("avviser et valg kategorien ikke tillater, og ukjente valg", () => {
    expect(lesKildevalg("fond", "gjeld")).toBeNull();
    expect(lesKildevalg("aksjer", "finansielle_investeringer")).toBeNull();
    expect(lesKildevalg(null, "bankinnskudd")).toBeNull();
  });
});

describe("erKryptokonto", () => {
  test("en konto er kryptokonto når kontotypen er krypto, uansett eiendelstype", () => {
    expect(erKryptokonto({ kontotype: "krypto" })).toBe(true);
    expect(erKryptokonto({ kontotype: "manuell" })).toBe(false);
  });
});
