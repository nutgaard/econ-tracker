import { describe, expect, test } from "bun:test";
import { markedsverdi } from "./bolig";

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
