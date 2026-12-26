import { describe, expect, test } from "bun:test";
import { eiendomNorgeIndeks, lesIndeksverdier } from "./eiendomNorge";

const svar = JSON.stringify([
  { maaned: "2026-10", verdi: 110.5 },
  { maaned: "2026-11", verdi: 111.25 },
]);

const ikkeKalt = async (): Promise<Response> => {
  throw new Error("skulle ikke hente");
};

describe("lesIndeksverdier", () => {
  test("gjør hver måned om til en kurs datert den første i måneden", () => {
    expect(lesIndeksverdier(svar)).toEqual([
      { dato: "2026-10-01", verdi: 110.5 },
      { dato: "2026-11-01", verdi: 111.25 },
    ]);
  });

  test("kaster når svaret ikke er en liste med måned og verdi", () => {
    expect(() => lesIndeksverdier(JSON.stringify({ graphData: {} }))).toThrow();
    expect(() => lesIndeksverdier(JSON.stringify([{ maaned: "2026-13", verdi: 1 }]))).toThrow();
  });
});

describe("eiendomNorgeIndeks", () => {
  test("feiler kontrollert uten å hente når endepunktet ikke er satt opp", async () => {
    const kilde = eiendomNorgeIndeks({}, ikkeKalt);
    await expect(kilde.hent({ fra: "2026-12-12", til: "2026-12-26" })).rejects.toThrow(/ikke satt opp/);
    expect(kilde.lenke).toBe("https://eiendomnorge.no/boligprisstatistikk/");
  });

  test("henter fra det oppsatte endepunktet med token", async () => {
    const kall: { url: string; auth: string | null }[] = [];
    const kilde = eiendomNorgeIndeks({ url: "https://indeks.example.com/bolig", token: "hemmelig" }, async (url, init) => {
      kall.push({ url, auth: new Headers(init?.headers).get("authorization") });
      return new Response(svar);
    });
    expect(await kilde.hent({ fra: "2026-12-12", til: "2026-12-26" })).toHaveLength(2);
    expect(kall).toEqual([{ url: "https://indeks.example.com/bolig", auth: "Bearer hemmelig" }]);
  });
});
