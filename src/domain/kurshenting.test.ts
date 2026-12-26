import { describe, expect, test } from "bun:test";
import type { Kursadapter, Kurspunkt } from "@/kilder/kursadapter";
import { kjorKurshenting } from "@/kilder/henting";
import { hentingsperiode, kildestatuser, lesMaalnokkel, maalnokkel, planleggKurshenting } from "./kurshenting";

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
