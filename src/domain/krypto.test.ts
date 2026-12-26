import { describe, expect, test } from "bun:test";
import type { Indekskurs } from "./indekskurs";
import { beholdningFor, kryptosaldo, kryptostatus, medKryptosaldoer, type Kryptobeholdning } from "./krypto";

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

describe("kryptosaldo", () => {
  test("er beholdning × BTC/NOK ved utgangen av måneden, avrundet til øre", () => {
    const saldo = kryptosaldo({
      maaned: "2026-11",
      kontoId: 7,
      beholdninger: [beholdning("2026-11-15", 0.123), beholdning("2026-12-01", 1)],
      kurser: [kurs("2026-11-29", 100_000.5), kurs("2026-12-01", 200_000)],
    });
    expect(saldo).toEqual({ type: "utregnet", belop: 12_300.06 });
  });

  test("blir et hull når beholdningen mangler", () => {
    const saldo = kryptosaldo({ maaned: "2026-11", kontoId: 7, beholdninger: [], kurser: [kurs("2026-11-29", 1000)] });
    expect(saldo).toEqual({ type: "mangler beholdning" });
  });

  test("blir et hull når kursen mangler", () => {
    const saldo = kryptosaldo({
      maaned: "2026-11",
      kontoId: 7,
      beholdninger: [beholdning("2026-11-15", 0.1)],
      kurser: [kurs("2026-12-01", 1000)],
    });
    expect(saldo).toEqual({ type: "mangler kurs" });
  });
});

describe("medKryptosaldoer", () => {
  test("legger til utregnet saldo der ingen saldo er ført, og lar ført saldo stå", () => {
    const avslutninger = [
      { maaned: "2026-10", saldoer: [{ kontoId: 7, belop: 500, kilde: "manuell" as const }] },
      { maaned: "2026-11", saldoer: [] },
    ];
    const resultat = medKryptosaldoer(avslutninger, [7], [beholdning("2026-10-01", 0.01)], [kurs("2026-10-01", 100_000)]);
    expect(resultat).toEqual([
      { maaned: "2026-10", saldoer: [{ kontoId: 7, belop: 500, kilde: "manuell" }] },
      { maaned: "2026-11", saldoer: [{ kontoId: 7, belop: 1000, kilde: "utregnet" }] },
    ]);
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
