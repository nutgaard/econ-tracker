import { describe, expect, test } from "bun:test";
import { fondsstolper } from "./fondsstolper";

describe("fondsstolper", () => {
  test("bredden er relativ til det største fondet, delt i nettoinnskudd og avkastning", () => {
    expect(
      fondsstolper([
        { nettoinnskudd: 600, naaverdi: 800 },
        { nettoinnskudd: 300, naaverdi: 400 },
      ]),
    ).toEqual([
      { innskudd: 0.75, avkastning: 0.25, tap: 0 },
      { innskudd: 0.375, avkastning: 0.125, tap: 0 },
    ]);
  });

  test("negativ avkastning vises som tap ut over nåverdien", () => {
    expect(fondsstolper([{ nettoinnskudd: 1_000, naaverdi: 800 }])).toEqual([{ innskudd: 0.8, avkastning: 0, tap: 0.2 }]);
  });

  test("uten andelskurs vises bare nettoinnskuddet", () => {
    expect(fondsstolper([{ nettoinnskudd: 500, naaverdi: null }, { nettoinnskudd: 250, naaverdi: 250 }])).toEqual([
      { innskudd: 1, avkastning: 0, tap: 0 },
      { innskudd: 0.5, avkastning: 0, tap: 0 },
    ]);
  });

  test("et fond solgt med gevinst har negativt nettoinnskudd og ingen stolpe", () => {
    expect(fondsstolper([{ nettoinnskudd: -300, naaverdi: 0 }, { nettoinnskudd: 100, naaverdi: 200 }])).toEqual([
      { innskudd: 0, avkastning: 0, tap: 0 },
      { innskudd: 0.5, avkastning: 0.5, tap: 0 },
    ]);
  });

  test("ingen fond med verdi gir tomme stolper", () => {
    expect(fondsstolper([{ nettoinnskudd: 0, naaverdi: 0 }])).toEqual([{ innskudd: 0, avkastning: 0, tap: 0 }]);
  });
});
