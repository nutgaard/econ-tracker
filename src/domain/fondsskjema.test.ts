import { describe, expect, test } from "bun:test";
import { lesAndelskurs, lesFondstransaksjon } from "./fondsskjema";

const gyldig = { kontoId: "1", verdipapirId: "10", dato: "2025-03-10", antall: "12,5", andelskurs: "1 234,56" };

describe("lesFondstransaksjon", () => {
  test("leser kjøp skrevet på norsk", () => {
    expect(lesFondstransaksjon(gyldig)).toEqual({
      type: "ok",
      verdi: { kontoId: 1, verdipapirId: 10, dato: "2025-03-10", antall: 12.5, andelskurs: 1_234.56 },
    });
  });

  test("salg føres med negativt antall, også med ekte minustegn", () => {
    const lest = lesFondstransaksjon({ ...gyldig, antall: "−30" });
    expect(lest.type === "ok" && lest.verdi.antall).toBe(-30);
  });

  test.each([
    { navn: "tomt antall", felt: { antall: "" }, ugyldige: ["antall"] },
    { navn: "antall 0", felt: { antall: "0" }, ugyldige: ["antall"] },
    { navn: "andelskurs som ikke er et tall", felt: { andelskurs: "abc" }, ugyldige: ["andelskurs"] },
    { navn: "andelskurs 0", felt: { andelskurs: "0" }, ugyldige: ["andelskurs"] },
    { navn: "negativ andelskurs", felt: { andelskurs: "-5" }, ugyldige: ["andelskurs"] },
    { navn: "dato som ikke finnes", felt: { dato: "2025-02-30" }, ugyldige: ["dato"] },
    { navn: "dato i feil format", felt: { dato: "10.03.2025" }, ugyldige: ["dato"] },
    { navn: "manglende fond", felt: { verdipapirId: "" }, ugyldige: ["verdipapirId"] },
    { navn: "manglende konto", felt: { kontoId: "x" }, ugyldige: ["kontoId"] },
    { navn: "flere feil", felt: { antall: "", dato: "" }, ugyldige: ["dato", "antall"] },
  ])("avviser $navn", ({ felt, ugyldige }) => {
    expect(lesFondstransaksjon({ ...gyldig, ...felt })).toEqual({ type: "feil", ugyldige: [...ugyldige] });
  });
});

describe("lesAndelskurs", () => {
  test("leser en manuelt ført andelskurs", () => {
    expect(lesAndelskurs({ verdipapirId: "10", dato: "2025-06-30", verdi: "321,5" })).toEqual({
      type: "ok",
      verdi: { verdipapirId: 10, dato: "2025-06-30", verdi: 321.5, kilde: "manuell" },
    });
  });

  test("avviser tom andelskurs og ugyldig dato", () => {
    expect(lesAndelskurs({ verdipapirId: "10", dato: "2025-13-01", verdi: "" })).toEqual({
      type: "feil",
      ugyldige: ["dato", "verdi"],
    });
  });
});
