import { describe, expect, test } from "bun:test";
import { lesAar, lesSats } from "./skatt";

describe("lesSats", () => {
  test.each([
    { tekst: "20", forventet: 0.2 },
    { tekst: "12,5", forventet: 0.125 },
    { tekst: "0", forventet: 0 },
    { tekst: " 25 % ", forventet: 0.25 },
    { tekst: "", forventet: null },
    { tekst: "101", forventet: null },
    { tekst: "-5", forventet: null },
    { tekst: "tjue", forventet: null },
  ])("«$tekst» gir $forventet", ({ tekst, forventet }) => {
    expect(lesSats(tekst)).toBe(forventet);
  });
});

describe("lesAar", () => {
  test.each([
    { tekst: "2024", forventet: 2024 },
    { tekst: " 2025 ", forventet: 2025 },
    { tekst: "24", forventet: null },
    { tekst: "", forventet: null },
    { tekst: "år", forventet: null },
  ])("«$tekst» gir $forventet", ({ tekst, forventet }) => {
    expect(lesAar(tekst)).toBe(forventet);
  });
});
