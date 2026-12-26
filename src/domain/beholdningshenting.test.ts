import { describe, expect, test } from "bun:test";
import type { Beholdningskilde } from "@/kilder/beholdningskilde";
import { kjorBeholdningshenting, planleggBeholdningshenting } from "./beholdningshenting";

const kilde = (hent: () => Promise<number>): Beholdningskilde => ({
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

describe("kjorBeholdningshenting", () => {
  test("lagrer hentet beholdning med dagens dato, og en kilde som feiler blir en feil", async () => {
    const resultat = await kjorBeholdningshenting(
      [
        { maal: { kontoId: 1 }, kilde: kilde(async () => 0.25) },
        {
          maal: { kontoId: 2 },
          kilde: kilde(async () => {
            throw new Error("Kilden svarte 503");
          }),
        },
      ],
      "2026-12-26",
    );
    expect(resultat).toEqual({
      beholdninger: [{ kontoId: 1, dato: "2026-12-26", antall: 0.25, kilde: "hentet" }],
      feil: [{ maal: { kontoId: 2 }, kilde: "Testbørs", lenke: "https://bors.example.com", melding: "Kilden svarte 503" }],
    });
  });
});
