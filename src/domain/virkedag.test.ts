import { describe, expect, test } from "bun:test";
import { erVirkedag, paaskedag, sisteVirkedag } from "./virkedag";

describe("paaskedag", () => {
  test.each([
    [2024, "2024-03-31"],
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2027, "2027-03-28"],
  ])("påskedag %i er %s", (aar, dato) => {
    expect(paaskedag(aar)).toBe(dato);
  });
});

describe("erVirkedag", () => {
  test.each([
    ["2026-03-04", true, "vanlig onsdag"],
    ["2026-03-07", false, "lørdag"],
    ["2026-03-08", false, "søndag"],
    ["2026-01-01", false, "nyttårsdag"],
    ["2026-05-01", false, "1. mai"],
    ["2026-05-14", false, "Kristi himmelfartsdag"],
    ["2026-05-25", false, "2. pinsedag"],
    ["2026-04-02", false, "skjærtorsdag"],
    ["2026-04-03", false, "langfredag"],
    ["2026-04-06", false, "2. påskedag"],
    ["2026-04-07", true, "dagen etter påske"],
    ["2025-05-19", true, "mandag etter 17. mai på en lørdag"],
    ["2026-12-24", false, "julaften: bankene holder stengt"],
    ["2026-12-31", false, "nyttårsaften: bankene holder stengt"],
  ])("%s er virkedag: %p (%s)", (dato, forventet) => {
    expect(erVirkedag(dato as string)).toBe(forventet as boolean);
  });
});

describe("sisteVirkedag", () => {
  test.each([
    ["2026-01", "2026-01-30", "31. er en lørdag"],
    ["2026-02", "2026-02-27", "28. er en lørdag"],
    ["2026-06", "2026-06-30", "vanlig tirsdag"],
    ["2026-12", "2026-12-30", "31. des er stengt"],
    ["2027-12", "2027-12-30", "31. des er fredag og stengt"],
    ["2024-03", "2024-03-27", "påske i slutten av mars: skjærtorsdag 28., langfredag 29., 2. påskedag 1. april"],
    ["2029-05", "2029-05-31", "vanlig torsdag i mai"],
    ["2004-05", "2004-05-28", "31. mai er 2. pinsedag"],
    ["2021-05", "2021-05-31", "pinse tidligere i mai"],
    ["2032-05", "2032-05-31", "mandag 31. mai"],
  ])("%s gir %s (%s)", (maaned, dato) => {
    expect(sisteVirkedag(maaned)).toBe(dato);
  });
});
