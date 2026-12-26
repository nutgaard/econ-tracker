import { describe, expect, test } from "bun:test";
import { tolkFondskjop } from "./fondskjop";
import type { Rutenett } from "./rutenett";

/** Et lite fondskjøpsark med samme oppsett som regnearket, med oppdiktede fond og tall. */
const fondskjop = (): Rutenett => [
  [null, "Fond", "Andeler", "NAV", "Verdi", null, null, null, null, "ÅR 2030"],
  ["03.02.2030", "Alfa Indeks", 10.5, 100, 1050, null, null, null, null, "Fond", "Oslo Børs Id", "NAV"],
  ["03.02.2030", "Beta Global", 20, 50.123456, 1002, null, null, null, null, "Alfa Indeks", "NO0000000001.ALFA-WOMF", 110],
  ["15.06.2030", "Alfa Indeks", -2.25, 120, -270, null, null, null, null, "Beta Global", "NO0000000002.BETA-WOMF", 55],
  [null, null, null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null, null, "TOTALT"],
  [null, null, null, null, null, null, null, null, null, "Fond", "Oslo Børs Id", "NAV"],
  [null, null, null, null, null, null, null, null, null, "Alfa Indeks", "NO0000000001.ALFA-WOMF", 110],
];

describe("tolkFondskjop", () => {
  test("transaksjonene leses med dato, fond, antall og andelskurs, og salg har negativt antall", () => {
    expect(tolkFondskjop(fondskjop()).transaksjoner).toEqual([
      { rad: 2, dato: "2030-02-03", fond: "Alfa Indeks", antall: 10.5, andelskurs: 100 },
      { rad: 3, dato: "2030-02-03", fond: "Beta Global", antall: 20, andelskurs: 50.123456 },
      { rad: 4, dato: "2030-06-15", fond: "Alfa Indeks", antall: -2.25, andelskurs: 120 },
    ]);
  });

  test("kontoen leses fra kolonne I når den er fylt ut", () => {
    const rutenett = fondskjop();
    rutenett[1][8] = "ASK";
    expect(tolkFondskjop(rutenett).transaksjoner.map((t) => t.konto)).toEqual(["ASK", undefined, undefined]);
  });

  test("fondene og identifikatorene leses fra oversiktene ved siden av, uten duplikater", () => {
    expect(tolkFondskjop(fondskjop()).verdipapirer).toEqual([
      { navn: "Alfa Indeks", identifikator: "NO0000000001.ALFA-WOMF" },
      { navn: "Beta Global", identifikator: "NO0000000002.BETA-WOMF" },
    ]);
  });

  test("samme fond med to ulike identifikatorer gir feil", () => {
    const rutenett = fondskjop();
    rutenett[7][10] = "NO0000000009.ANNEN-WOMF";
    expect(() => tolkFondskjop(rutenett)).toThrow();
  });

  test.each([
    { navn: "ugyldig dato", kolonne: 0, verdi: "2030-02-03" },
    { navn: "antall som tekst", kolonne: 2, verdi: "mange" },
    { navn: "antall null", kolonne: 2, verdi: 0 },
    { navn: "andelskurs null", kolonne: 3, verdi: 0 },
    { navn: "mangler fond", kolonne: 1, verdi: null },
  ])("$navn gir feil", ({ kolonne, verdi }) => {
    const rutenett = fondskjop();
    rutenett[1][kolonne] = verdi;
    expect(() => tolkFondskjop(rutenett)).toThrow();
  });
});
