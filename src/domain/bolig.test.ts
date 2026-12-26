import { describe, expect, test } from "bun:test";
import { boligsaldoer, markedsverdi, medBoligsaldoer } from "./bolig";

const bolig = { kontoId: 1, kjopesum: 3_000_000, indeksVedKjop: 200 };

describe("markedsverdi", () => {
  test.each([
    { navn: "uendret indeks gir kjøpesummen", indeks: 200, forventet: 3_000_000 },
    { navn: "indeksen har steget 10 %", indeks: 220, forventet: 3_300_000 },
    { navn: "indeksen har falt", indeks: 190, forventet: 2_850_000 },
  ])("$navn", ({ indeks, forventet }) => {
    expect(markedsverdi(bolig, indeks)).toBe(forventet);
  });

  test("rundes til hele øre", () => {
    expect(markedsverdi({ kontoId: 1, kjopesum: 1_000_000, indeksVedKjop: 300 }, 301)).toBe(1_003_333.33);
  });
});

describe("boligsaldoer", () => {
  const indekser = [
    { maaned: "2025-02", verdi: 210 },
    { maaned: "2025-03", verdi: 220 },
  ];

  test("gir utregnet saldo fra kjøpesum og indeksen for måneden", () => {
    expect(boligsaldoer({ maaned: "2025-03", boliger: [bolig], indekser })).toEqual([
      { kontoId: 1, belop: 3_300_000, kilde: "utregnet" },
    ]);
  });

  test("uten indeks for måneden blir det ingen saldo", () => {
    expect(boligsaldoer({ maaned: "2025-04", boliger: [bolig], indekser })).toEqual([]);
  });
});

describe("medBoligsaldoer", () => {
  const indekser = [{ maaned: "2025-03", verdi: 220 }];

  test("legger utregnet boligsaldo til saldoene i månedsavslutningen", () => {
    const avslutninger = [{ maaned: "2025-03", saldoer: [{ kontoId: 2, belop: 1_000, kilde: "manuell" as const }] }];
    expect(medBoligsaldoer(avslutninger, [bolig], indekser)).toEqual([
      {
        maaned: "2025-03",
        saldoer: [
          { kontoId: 2, belop: 1_000, kilde: "manuell" },
          { kontoId: 1, belop: 3_300_000, kilde: "utregnet" },
        ],
      },
    ]);
  });

  test("en ført saldo på boligen går foran den utregnede", () => {
    const fort = { kontoId: 1, belop: 3_100_000, kilde: "manuell" as const };
    expect(medBoligsaldoer([{ maaned: "2025-03", saldoer: [fort] }], [bolig], indekser)).toEqual([
      { maaned: "2025-03", saldoer: [fort] },
    ]);
  });
});
