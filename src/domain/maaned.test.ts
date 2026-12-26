import { describe, expect, test } from "bun:test";
import { erMaaned, forrigeMaaned, maanederMellom, nesteMaaned } from "./maaned";

describe("maaned", () => {
  test.each([
    ["2025-01", "2024-12", "2025-02"],
    ["2025-12", "2025-11", "2026-01"],
  ])("%s ligger mellom %s og %s", (maaned, forrige, neste) => {
    expect(forrigeMaaned(maaned)).toBe(forrige);
    expect(nesteMaaned(maaned)).toBe(neste);
  });

  test("lister månedene mellom to måneder over et årsskifte", () => {
    expect(maanederMellom("2024-11", "2025-02")).toEqual(["2024-11", "2024-12", "2025-01", "2025-02"]);
    expect(maanederMellom("2025-02", "2025-01")).toEqual([]);
  });

  test.each([
    ["2025-03", true],
    ["2025-13", false],
    ["2025-3", false],
    ["mars", false],
  ])("«%s» er en måned: %s", (verdi, forventet) => {
    expect(erMaaned(verdi)).toBe(forventet);
  });
});
