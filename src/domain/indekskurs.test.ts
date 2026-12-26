import { describe, expect, test } from "bun:test";
import { indekskursFor, indeksverdier, type Indekskurs } from "./indekskurs";

const btc = (dato: string, verdi: number, kilde: Indekskurs["kilde"] = "hentet"): Indekskurs => ({
  indeks: "btc-nok",
  dato,
  verdi,
  kilde,
});

describe("indekskursFor", () => {
  test("bruker siste kurs på eller før datoen", () => {
    const kurser = [btc("2026-12-29", 100), btc("2026-12-30", 110), btc("2027-01-02", 120)];
    expect(indekskursFor(kurser, "btc-nok", "2026-12-31")?.verdi).toBe(110);
  });

  test("lar en manuell kurs gå foran en hentet samme dag", () => {
    const kurser = [btc("2026-12-30", 110), btc("2026-12-30", 105, "manuell")];
    expect(indekskursFor(kurser, "btc-nok", "2026-12-31")?.verdi).toBe(105);
  });

  test("blander ikke indekser", () => {
    const kurser: Indekskurs[] = [{ indeks: "boligprisindeks", dato: "2026-12-01", verdi: 100, kilde: "hentet" }];
    expect(indekskursFor(kurser, "btc-nok", "2026-12-31")).toBeNull();
  });
});

describe("indeksverdier", () => {
  test("gir én boligprisindeks per måned, eldste først, med manuell foran hentet", () => {
    const kurser: Indekskurs[] = [
      { indeks: "boligprisindeks", dato: "2026-11-01", verdi: 111, kilde: "hentet" },
      { indeks: "boligprisindeks", dato: "2026-10-01", verdi: 110, kilde: "hentet" },
      { indeks: "boligprisindeks", dato: "2026-11-01", verdi: 112, kilde: "manuell" },
      btc("2026-11-01", 999),
    ];
    expect(indeksverdier(kurser, "boligprisindeks")).toEqual([
      { maaned: "2026-10", verdi: 110 },
      { maaned: "2026-11", verdi: 112 },
    ]);
  });
});
