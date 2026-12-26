import { describe, expect, test } from "bun:test";
import type { Beholdningsadapter } from "@/kilder/beholdningsadapter";
import { planleggBeholdningshenting, samleBeholdningsresultater } from "./beholdningshenting";

const kilde = (hent: () => Promise<number>): Beholdningsadapter => ({
  navn: "Testbørs",
  lenke: "https://bors.example.com",
  hent,
});

describe("planleggBeholdningshenting", () => {
  test("lager én jobb per kryptokonto som hentes fra Coinbase", () => {
    const coinbase = kilde(async () => 1);
    const jobber = planleggBeholdningshenting({
      kryptokontoer: [
        { id: 1, kryptokilde: "coinbase" },
        { id: 2, kryptokilde: "manuell" },
      ],
      kilder: { coinbase },
    });
    expect(jobber).toEqual([{ maal: { kontoId: 1 }, kilde: coinbase }]);
  });
});

describe("samleBeholdningsresultater", () => {
  test("en hentet beholdning dateres med dagens dato, og en kilde som feilet blir en feil", () => {
    const jobber = [
      { maal: { kontoId: 1 }, kilde: kilde(async () => 0) },
      { maal: { kontoId: 2 }, kilde: kilde(async () => 0) },
    ];
    const resultat = samleBeholdningsresultater(
      jobber,
      [
        { status: "fulfilled", value: 0.25 },
        { status: "rejected", reason: new Error("Kilden svarte 503") },
      ],
      "2026-12-26",
    );
    expect(resultat).toEqual({
      beholdninger: [{ kontoId: 1, dato: "2026-12-26", antall: 0.25, kilde: "hentet" }],
      feil: [{ maal: { kontoId: 2 }, kilde: "Testbørs", lenke: "https://bors.example.com", melding: "Kilden svarte 503" }],
    });
  });
});
