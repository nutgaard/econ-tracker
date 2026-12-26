import { describe, expect, test } from "bun:test";
import { formuetabell } from "./formuetabell";
import { formueserier } from "./formueserier";

const saldo = (kontoId: number, belop: number) => ({ kontoId, belop, kilde: "manuell" as const });

const kontoer = [
  { id: 1, kategori: "bankinnskudd" as const, avsluttet: null },
  { id: 2, kategori: "finansielle_investeringer" as const, avsluttet: null },
  { id: 3, kategori: "bolig" as const, avsluttet: null },
  { id: 4, kategori: "gjeld" as const, avsluttet: null },
];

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
});
