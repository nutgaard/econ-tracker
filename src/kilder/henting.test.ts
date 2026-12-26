import { describe, expect, test } from "bun:test";
import type { Beholdningsadapter } from "./beholdningsadapter";
import { kjorBeholdningshenting, kjorKurshenting } from "./henting";
import type { Kursadapter, Kurspunkt } from "./kursadapter";

const fast = (navn: string, kurser: Kurspunkt[]): Kursadapter => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => kurser,
});

const feilende = (navn: string, melding: string): Kursadapter => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => {
    throw new Error(melding);
  },
});

const kilde = (hent: () => Promise<number>): Beholdningsadapter => ({
  navn: "Testbørs",
  lenke: "https://bors.example.com",
  hent,
});

const periode = { fra: "2026-12-12", til: "2026-12-26" };

describe("kjorKurshenting", () => {
  test("lagrer hentede kurser per verdipapir og indeks med kilde «hentet»", async () => {
    const resultat = await kjorKurshenting(
      [
        { maal: { verdipapirId: 7 }, kilde: fast("fond", [{ dato: "2026-12-22", verdi: 101.5 }]) },
        { maal: { indeks: "btc-nok" }, kilde: fast("btc", [{ dato: "2026-12-26", verdi: 500000 }]) },
      ],
      periode,
    );
    expect(resultat.verdipapirkurser).toEqual([{ verdipapirId: 7, dato: "2026-12-22", verdi: 101.5, kilde: "hentet" }]);
    expect(resultat.indekskurser).toEqual([{ indeks: "btc-nok", dato: "2026-12-26", verdi: 500000, kilde: "hentet" }]);
    expect(resultat.feil).toEqual([]);
  });

  test("en kilde som feiler blir en feil med lenke uten å stoppe de andre", async () => {
    const resultat = await kjorKurshenting(
      [
        { maal: { indeks: "boligprisindeks" }, kilde: feilende("bolig", "ikke satt opp") },
        { maal: { verdipapirId: 7 }, kilde: fast("fond", [{ dato: "2026-12-22", verdi: 101.5 }]) },
      ],
      periode,
    );
    expect(resultat.verdipapirkurser).toHaveLength(1);
    expect(resultat.feil).toEqual([
      { maal: { indeks: "boligprisindeks" }, kilde: "bolig", lenke: "https://bolig.example.com", melding: "ikke satt opp" },
    ]);
  });

  test("en kilde uten kurser i perioden er ikke en feil", async () => {
    const resultat = await kjorKurshenting([{ maal: { verdipapirId: 7 }, kilde: fast("fond", []) }], periode);
    expect(resultat).toEqual({ verdipapirkurser: [], indekskurser: [], feil: [] });
  });

  test("sender perioden til kildene", async () => {
    const perioder: unknown[] = [];
    const kilde: Kursadapter = { navn: "x", lenke: "", hent: async (p) => (perioder.push(p), []) };
    await kjorKurshenting([{ maal: { verdipapirId: 1 }, kilde }], periode);
    expect(perioder).toEqual([periode]);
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
