import { describe, expect, test } from "bun:test";
import type { Indekskurs } from "./indekskurs";
import { beholdningFor, kryptostatus, type Kryptobeholdning } from "./krypto";

const kurs = (dato: string, verdi: number, kilde: Indekskurs["kilde"] = "hentet"): Indekskurs => ({
  indeks: "btc-nok",
  dato,
  verdi,
  kilde,
});
const beholdning = (dato: string, antall: number, kilde: Kryptobeholdning["kilde"] = "hentet"): Kryptobeholdning => ({
  kontoId: 7,
  dato,
  antall,
  kilde,
});

describe("beholdningFor", () => {
  test("gir siste beholdning på eller før datoen, med manuell foran hentet samme dag", () => {
    const beholdninger = [beholdning("2026-11-20", 0.4), beholdning("2026-11-28", 0.5), beholdning("2026-11-28", 0.45, "manuell")];
    expect(beholdningFor(beholdninger, 7, "2026-11-30")?.antall).toBe(0.45);
    expect(beholdningFor(beholdninger, 7, "2026-11-25")?.antall).toBe(0.4);
    expect(beholdningFor(beholdninger, 8, "2026-11-30")).toBeNull();
  });
});

describe("kryptostatus", () => {
  test("viser beholdning, kurs og verdi på en dato, og null verdi når kursen mangler", () => {
    const beholdninger = [beholdning("2026-12-20", 0.2)];
    expect(kryptostatus({ kontoId: 7, dato: "2026-12-26", beholdninger, kurser: [kurs("2026-12-26", 50_000)] })).toEqual({
      beholdning: beholdninger[0],
      kurs: kurs("2026-12-26", 50_000),
      verdi: 10_000,
    });
    expect(kryptostatus({ kontoId: 7, dato: "2026-12-26", beholdninger, kurser: [] })).toEqual({
      beholdning: beholdninger[0],
      kurs: null,
      verdi: null,
    });
  });
});
