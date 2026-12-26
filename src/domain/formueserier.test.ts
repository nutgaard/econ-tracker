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

/** Månedsavslutninger med bare bankinnskudd, én per oppgitt måned. */
const bankmaaneder = (belop: Record<string, number>) =>
  Object.entries(belop).map(([maaned, b]) => ({ maaned, saldoer: [saldo(1, b)] }));

const trendFor = (avslutninger: ReturnType<typeof bankmaaneder>, nokkel = "nettoformue") =>
  formueserier(formuetabell({ kontoer, avslutninger })).serier.find((s) => s.nokkel === nokkel)?.trend.helePerioden;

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
      const trend = trendFor(bankmaaneder({ "2025-01": 10_000, "2025-02": 11_000, "2025-03": 12_000, "2025-04": 13_000 }));
      expect(trend?.stigning).toBeCloseTo(1_000);
      expect(trend?.konstantledd).toBeCloseTo(10_000);
    });

    test("hopper over hull uten å flytte månedene, så stigningen er per kalendermåned", () => {
      // Februar mangler. Pakkes punktene sammen, blir stigningen 1 500 i stedet for 1 000.
      const trend = trendFor(bankmaaneder({ "2025-01": 10_000, "2025-03": 12_000, "2025-04": 13_000 }));
      expect(trend?.stigning).toBeCloseTo(1_000);
      expect(trend?.konstantledd).toBeCloseTo(10_000);
    });

    test("færre enn 3 punkter gir ingen trend", () => {
      expect(trendFor(bankmaaneder({ "2025-01": 10_000, "2025-03": 12_000 }))).toBeNull();
      expect(trendFor(bankmaaneder({ "2025-01": 10_000 }))).toBeNull();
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
