import { describe, expect, test } from "bun:test";
import { erGyldigCronkall } from "./cron";

const hemmelighet = "en-lang-test-hemmelighet";

describe("erGyldigCronkall", () => {
  test("godtar Bearer med riktig hemmelighet", () => {
    expect(erGyldigCronkall(`Bearer ${hemmelighet}`, hemmelighet)).toBe(true);
  });

  test("avviser feil, manglende eller annerledes formatert header", () => {
    expect(erGyldigCronkall(`Bearer ${hemmelighet}x`, hemmelighet)).toBe(false);
    expect(erGyldigCronkall(null, hemmelighet)).toBe(false);
    expect(erGyldigCronkall(hemmelighet, hemmelighet)).toBe(false);
  });

  test("avviser alt når hemmeligheten mangler eller er for kort", () => {
    expect(erGyldigCronkall("Bearer ", "")).toBe(false);
    expect(erGyldigCronkall("Bearer undefined", undefined)).toBe(false);
    expect(erGyldigCronkall("Bearer kort", "kort")).toBe(false);
  });
});
