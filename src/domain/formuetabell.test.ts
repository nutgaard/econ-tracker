import { describe, expect, test } from "bun:test";
import { formuetabell } from "./formuetabell";

const saldo = (kontoId: number, belop: number) => ({ kontoId, belop, kilde: "manuell" as const });

describe("formuetabell", () => {
  const kontoer = [
    { id: 1, kategori: "bankinnskudd" as const, avsluttet: null },
    { id: 2, kategori: "gjeld" as const, avsluttet: null },
  ];

  test("viser én rad per måned fra første månedsavslutning, med hull der månedsavslutning mangler", () => {
    const rader = formuetabell({
      kontoer,
      avslutninger: [
        { maaned: "2024-11", saldoer: [saldo(1, 10_000), saldo(2, 4_000)] },
        { maaned: "2025-02", saldoer: [saldo(1, 12_000), saldo(2, 3_000)] },
      ],
    });
    expect(rader.map((r) => [r.maaned, r.resultat?.nettoformue ?? "hull"])).toEqual([
      ["2024-11", 6_000],
      ["2024-12", "hull"],
      ["2025-01", "hull"],
      ["2025-02", 9_000],
    ]);
  });

  test("fyller ut med hull fram til en gitt måned", () => {
    const rader = formuetabell({
      kontoer,
      avslutninger: [{ maaned: "2025-11", saldoer: [saldo(1, 1_000)] }],
      tilOgMed: "2026-02",
    });
    expect(rader.map((r) => [r.maaned, r.resultat === null])).toEqual([
      ["2025-11", false],
      ["2025-12", true],
      ["2026-01", true],
      ["2026-02", true],
    ]);
  });

  test("uten månedsavslutninger er tabellen tom", () => {
    expect(formuetabell({ kontoer, avslutninger: [] })).toEqual([]);
  });

  test("en konto mangler ikke i måneder før den fikk sin første saldo", () => {
    const rader = formuetabell({
      kontoer,
      avslutninger: [
        { maaned: "2025-01", saldoer: [saldo(1, 1_000)] },
        { maaned: "2025-02", saldoer: [saldo(1, 1_000), saldo(2, 500)] },
        { maaned: "2025-03", saldoer: [saldo(2, 500)] },
      ],
    });
    expect(rader.map((r) => r.resultat?.mangler)).toEqual([[], [], [1]]);
  });

  test("en ny konto uten saldo mangler fra måneden den ble opprettet", () => {
    const rader = formuetabell({
      kontoer: [...kontoer, { id: 3, kategori: "losore" as const, avsluttet: null, fraMaaned: "2025-02" }],
      avslutninger: [
        { maaned: "2025-01", saldoer: [saldo(1, 1_000), saldo(2, 1_000)] },
        { maaned: "2025-02", saldoer: [saldo(1, 1_000), saldo(2, 1_000)] },
      ],
    });
    expect(rader.map((r) => r.resultat?.mangler)).toEqual([[], [3]]);
  });
});

describe("formuetabell: skattemessig formue", () => {
  test("bruker satsen for året i hver måned", () => {
    const rader = formuetabell({
      kontoer: [{ id: 1, kategori: "finansielle_investeringer", avsluttet: null, eiendelstype: "aksjefond" }],
      avslutninger: [
        { maaned: "2024-12", saldoer: [{ kontoId: 1, belop: 100_000, kilde: "manuell" }] },
        { maaned: "2025-01", saldoer: [{ kontoId: 1, belop: 100_000, kilde: "manuell" }] },
      ],
      skattegrunnlag: {
        verdsettelsesrabatter: [
          { aar: 2024, eiendelstype: "aksjefond", sats: 0.25 },
          { aar: 2025, eiendelstype: "aksjefond", sats: 0.2 },
        ],
        formuesverdier: [],
      },
    });
    expect(rader.map((r) => r.resultat?.skattemessigFormue)).toEqual([75_000, 80_000]);
  });
});
