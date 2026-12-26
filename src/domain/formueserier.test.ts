import { describe, expect, test } from "bun:test";
import { formuetabell } from "./formuetabell";
import { formueserier } from "./formueserier";
import { kontoFor } from "./testdata";

const saldo = (kontoId: number, belop: number) => ({ kontoId, belop, kilde: "manuell" as const });

const kontoer = [
  kontoFor(1, "bankinnskudd"),
  kontoFor(2, "finansielle_investeringer"),
  kontoFor(3, "bolig"),
  kontoFor(4, "gjeld"),
];

/** Månedsavslutninger med bare bankinnskudd fra januar 2025, én per verdi. Null er en måned uten avslutning. */
const bankrekke = (belop: readonly (number | null)[]) =>
  belop.flatMap((b, i) =>
    b === null ? [] : [{ maaned: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, saldoer: [saldo(1, b)] }],
  );

/** Trenden til én serie, regnet fra avslutningene. */
const trendFor = (avslutninger: ReturnType<typeof bankrekke>, { nokkel = "nettoformue", tilOgMed }: { nokkel?: string; tilOgMed?: string } = {}) =>
  formueserier(formuetabell({ kontoer, avslutninger, tilOgMed })).serier.find((s) => s.nokkel === nokkel)!.trend;

describe("formueserier", () => {
  test("gir nettoformue, eiendeler, gjeld og bankinnskudd + finansielle investeringer per måned", () => {
    const rader = formuetabell({
      kontoer,
      avslutninger: [{ maaned: "2025-01", saldoer: [saldo(1, 10_000), saldo(2, 5_000), saldo(3, 100_000), saldo(4, 60_000)] }],
    });
    const { maaneder, serier } = formueserier(rader);
    expect(maaneder).toEqual(["2025-01"]);
    expect(serier.map((s) => [s.nokkel, s.navn, s.verdier])).toEqual([
      ["nettoformue", "Nettoformue", [55_000]],
      ["eiendeler", "Eiendeler", [115_000]],
      ["gjeld", "Gjeld", [60_000]],
      // Boligen har ingen formuesverdi, så skattemessig formue mangler.
      ["skattemessig_formue", "Skattemessig formue", [null]],
      ["bank_og_finans", "Bankinnskudd + finansielle investeringer", [15_000]],
    ]);
  });

  test("skattemessig formue bruker formuesverdien for boligen og rabatten for året", () => {
    const rader = formuetabell({
      kontoer: [...kontoer.slice(0, 1), { ...kontoer[1], eiendelstype: "aksjefond" }, ...kontoer.slice(2)],
      avslutninger: [{ maaned: "2025-01", saldoer: [saldo(1, 10_000), saldo(2, 5_000), saldo(3, 100_000), saldo(4, 60_000)] }],
      skattegrunnlag: {
        verdsettelsesrabatter: [{ aar: 2025, eiendelstype: "aksjefond", sats: 0.2 }],
        formuesverdier: [{ kontoId: 3, aar: 2025, verdi: 25_000 }],
      },
    });
    const skattemessig = formueserier(rader).serier.find((s) => s.nokkel === "skattemessig_formue");
    // 10 000 + 4 000 + 25 000 − 60 000
    expect(skattemessig?.verdier).toEqual([-21_000]);
  });

  test("måneder uten månedsavslutning blir null i alle serier, ikke interpolert", () => {
    const rader = formuetabell({
      kontoer,
      avslutninger: [
        { maaned: "2025-01", saldoer: [saldo(1, 10_000)] },
        { maaned: "2025-03", saldoer: [saldo(1, 30_000)] },
      ],
    });
    const { maaneder, serier } = formueserier(rader);
    expect(maaneder).toEqual(["2025-01", "2025-02", "2025-03"]);
    expect(serier[0].verdier).toEqual([10_000, null, 30_000]);
    expect(serier.every((s) => s.verdier[1] === null)).toBe(true);
  });

  test("ingen måneder gir tomme serier", () => {
    const { maaneder, serier } = formueserier([]);
    expect(maaneder).toEqual([]);
    expect(serier.every((s) => s.verdier.length === 0)).toBe(true);
  });

  describe("trend for hele perioden", () => {
    test("gir eksakt stigning og linje for data på en rett linje", () => {
      const trend = trendFor(bankrekke([10_000, 11_000, 12_000, 13_000])).helePerioden;
      expect(trend?.stigning).toBeCloseTo(1_000);
      expect(trend?.konstantledd).toBeCloseTo(10_000);
    });

    test("hopper over hull uten å flytte månedene, så stigningen er per kalendermåned", () => {
      // Februar mangler. Pakkes punktene sammen, blir stigningen 1 500 i stedet for 1 000.
      const trend = trendFor(bankrekke([10_000, null, 12_000, 13_000])).helePerioden;
      expect(trend?.stigning).toBeCloseTo(1_000);
      expect(trend?.konstantledd).toBeCloseTo(10_000);
    });

    test("færre enn 3 punkter gir ingen trend", () => {
      expect(trendFor(bankrekke([10_000, null, 12_000])).helePerioden).toBeNull();
      expect(trendFor(bankrekke([10_000])).helePerioden).toBeNull();
    });

    test("skattemessig formue regnes bare fra månedene der den finnes", () => {
      // Boligen har formuesverdi for 2025, ikke for 2024, så skattemessig formue mangler i 2024.
      const rader = formuetabell({
        kontoer: [kontoFor(1, "bankinnskudd"), kontoFor(3, "bolig")],
        avslutninger: Object.entries({ "2024-11": 10_000, "2024-12": 50_000, "2025-01": 12_000, "2025-02": 13_000, "2025-03": 14_000 }).map(
          ([maaned, b]) => ({ maaned, saldoer: [saldo(1, b), saldo(3, 100_000)] }),
        ),
        skattegrunnlag: { verdsettelsesrabatter: [], formuesverdier: [{ kontoId: 3, aar: 2025, verdi: 20_000 }] },
      });
      const skattemessig = formueserier(rader).serier.find((s) => s.nokkel === "skattemessig_formue");
      expect(skattemessig?.verdier).toEqual([null, null, 32_000, 33_000, 34_000]);
      expect(skattemessig?.trend.helePerioden?.stigning).toBeCloseTo(1_000);
      expect(skattemessig?.trend.helePerioden?.konstantledd).toBeCloseTo(30_000);
    });
  });

  describe("trend for siste 12 måneder", () => {
    test("regnes bare fra de 12 siste månedene på tidsaksen", () => {
      // 15 måneder: tre høye måneder først, så en rett linje med stigning 1 000 de siste 12.
      const trend = trendFor(bankrekke([40_000, 40_000, 40_000, ...Array.from({ length: 12 }, (_, i) => 13_000 + i * 1_000)]));
      expect(trend.siste12?.stigning).toBeCloseTo(1_000);
      expect(trend.siste12?.konstantledd).toBeCloseTo(10_000);
      expect(trend.helePerioden?.stigning).not.toBeCloseTo(1_000);
    });

    test("når den nyeste måneden er et hull, er vinduet fortsatt de 12 siste månedene på tidsaksen", () => {
      // Mars 2026 mangler. Tas de 12 siste punktene i stedet, kommer en høy måned med og trekker stigningen ned.
      const trend = trendFor(
        bankrekke([40_000, 40_000, 40_000, ...Array.from({ length: 11 }, (_, i) => 13_000 + i * 1_000)]),
        { tilOgMed: "2026-03" },
      );
      expect(trend.siste12?.stigning).toBeCloseTo(1_000);
      expect(trend.siste12?.konstantledd).toBeCloseTo(10_000);
    });

    test("færre enn 3 punkter i vinduet gir ingen trend", () => {
      // Bare to av de 12 siste månedene har månedsavslutning.
      const trend = trendFor(bankrekke([10_000, 11_000, 12_000, null, null, null, null, null, null, null, null, null, null, 15_000, 16_000]));
      expect(trend.siste12).toBeNull();
      expect(trend.helePerioden).not.toBeNull();
    });

    test("med 12 måneder eller mindre historikk er trendene like", () => {
      const trend = trendFor(bankrekke([10_000, 12_000, 11_000, 15_000, 14_000, 18_000, 17_000, 16_000, 20_000, 19_000, 23_000, 22_000]));
      expect(trend.siste12).not.toBeNull();
      expect(trend.siste12).toEqual(trend.helePerioden);
    });

    test("er en egen trend først når historikken er lengre enn 12 måneder", () => {
      const serierFor = (antall: number) =>
        formueserier(formuetabell({ kontoer, avslutninger: bankrekke(Array.from({ length: antall }, (_, i) => 10_000 + i * 1_000)) }));
      expect(serierFor(12).siste12ErEgen).toBe(false);
      expect(serierFor(13).siste12ErEgen).toBe(true);
      expect(formueserier([]).siste12ErEgen).toBe(false);
    });
  });

  test("gjeld har god retning ned, de andre seriene opp", () => {
    const { serier } = formueserier([]);
    expect(serier.map((s) => [s.nokkel, s.godRetning])).toEqual([
      ["nettoformue", "opp"],
      ["eiendeler", "opp"],
      ["gjeld", "ned"],
      ["skattemessig_formue", "opp"],
      ["bank_og_finans", "opp"],
    ]);
  });
});
