import { describe, expect, test } from "bun:test";
import { coinbaseSpotkurs, lesCoinbaseSpot } from "./coinbase";

const svar = JSON.stringify({ data: { amount: "123456.78", base: "BTC", currency: "NOK" } });

describe("lesCoinbaseSpot", () => {
  test("leser beløpet, som Coinbase sender som tekst", () => {
    expect(lesCoinbaseSpot(svar)).toBe(123456.78);
  });

  test("kaster når valutaen ikke er NOK", () => {
    const usd = JSON.stringify({ data: { amount: "1000", base: "BTC", currency: "USD" } });
    expect(() => lesCoinbaseSpot(usd)).toThrow(/NOK/);
  });

  test("kaster når beløpet mangler", () => {
    expect(() => lesCoinbaseSpot(JSON.stringify({ errors: [{ id: "not_found" }] }))).toThrow();
  });
});

describe("coinbaseSpotkurs", () => {
  test("henter spotkursen og daterer den med periodens siste dag", async () => {
    const kall: string[] = [];
    const kilde = coinbaseSpotkurs(async (url) => {
      kall.push(url);
      return new Response(svar);
    });
    expect(await kilde.hent({ fra: "2026-12-12", til: "2026-12-26" })).toEqual([
      { dato: "2026-12-26", verdi: 123456.78 },
    ]);
    expect(kall).toEqual(["https://api.coinbase.com/v2/prices/BTC-NOK/spot"]);
  });
});
