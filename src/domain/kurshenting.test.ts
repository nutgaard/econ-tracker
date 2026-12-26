import { describe, expect, test } from "bun:test";
import type { Kurskilde, Kurspunkt } from "@/kilder/kurskilde";
import { hentingsperiode, kildestatuser, kjorKurshenting, lesMaalnokkel, maalnokkel, planleggKurshenting } from "./kurshenting";

const fast = (navn: string, kurser: Kurspunkt[]): Kurskilde => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => kurser,
});

const feilende = (navn: string, melding: string): Kurskilde => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => {
    throw new Error(melding);
  },
});

const periode = { fra: "2026-12-12", til: "2026-12-26" };

describe("hentingsperiode", () => {
  test("går 14 dager bakover fra i dag, så forsinkede og hoppede dager tas igjen", () => {
    expect(hentingsperiode("2026-12-26")).toEqual({ fra: "2026-12-12", til: "2026-12-26" });
    expect(hentingsperiode("2027-01-05")).toEqual({ fra: "2026-12-22", til: "2027-01-05" });
  });
});

describe("planleggKurshenting", () => {
  test("lager én jobb per verdipapir og én per indeks", () => {
    const jobber = planleggKurshenting({
      verdipapirer: [
        { id: 1, identifikator: "A" },
        { id: 2, identifikator: "B" },
      ],
      andelskurs: (identifikator) => fast(identifikator, []),
      indekser: { "btc-nok": fast("btc", []), boligprisindeks: fast("bolig", []) },
    });
    expect(jobber.map((j) => [j.maal, j.kilde.navn])).toEqual([
      [{ verdipapirId: 1 }, "A"],
      [{ verdipapirId: 2 }, "B"],
      [{ indeks: "btc-nok" }, "btc"],
      [{ indeks: "boligprisindeks" }, "bolig"],
    ]);
  });
});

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
    const kilde: Kurskilde = { navn: "x", lenke: "", hent: async (p) => (perioder.push(p), []) };
    await kjorKurshenting([{ maal: { verdipapirId: 1 }, kilde }], periode);
    expect(perioder).toEqual([periode]);
  });
});

describe("maalnokkel", () => {
  test.each([[{ verdipapirId: 3 }], [{ indeks: "btc-nok" as const }], [{ kontoId: 5 }]])("%o kan lagres og leses igjen", (maal) => {
    expect(lesMaalnokkel(maalnokkel(maal))).toEqual(maal);
  });

  test("ukjente nøkler leses som null", () => {
    expect(lesMaalnokkel("indeks:ukjent")).toBeNull();
    expect(lesMaalnokkel("tull")).toBeNull();
  });
});

describe("kildestatuser", () => {
  test("gir én status per jobb, med feilmeldingen for jobbene som feilet", async () => {
    const jobber = [
      { maal: { verdipapirId: 1 }, kilde: fast("a", []) },
      { maal: { indeks: "btc-nok" as const }, kilde: feilende("b", "Kilden svarte 500") },
    ];
    const { feil } = await kjorKurshenting(jobber, periode);
    expect(kildestatuser(jobber, feil)).toEqual([
      { maal: { verdipapirId: 1 }, kilde: "a", lenke: "https://a.example.com", melding: null },
      { maal: { indeks: "btc-nok" }, kilde: "b", lenke: "https://b.example.com", melding: "Kilden svarte 500" },
    ]);
  });
});
