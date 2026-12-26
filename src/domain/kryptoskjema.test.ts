import { describe, expect, test } from "bun:test";
import { lesBtcKurs, lesKryptobeholdning } from "./kryptoskjema";

describe("lesKryptobeholdning", () => {
  test("leser en manuell beholdning med norsk desimalkomma", () => {
    expect(lesKryptobeholdning({ kontoId: "3", dato: "2026-11-30", antall: "0,12345678" })).toEqual({
      type: "ok",
      verdi: { kontoId: 3, dato: "2026-11-30", antall: 0.12345678, kilde: "manuell" },
    });
  });

  test("godtar 0, men ikke negativ beholdning eller ugyldig dato", () => {
    expect(lesKryptobeholdning({ kontoId: "3", dato: "2026-11-30", antall: "0" }).type).toBe("ok");
    expect(lesKryptobeholdning({ kontoId: "3", dato: "2026-02-30", antall: "-1" })).toEqual({
      type: "feil",
      ugyldige: ["dato", "antall"],
    });
  });
});

describe("lesBtcKurs", () => {
  test("leser en manuell BTC/NOK-kurs", () => {
    expect(lesBtcKurs({ dato: "2026-11-30", verdi: "100 000,5" })).toEqual({
      type: "ok",
      verdi: { indeks: "btc-nok", dato: "2026-11-30", verdi: 100_000.5, kilde: "manuell" },
    });
  });

  test("avviser en kurs som ikke er positiv", () => {
    expect(lesBtcKurs({ dato: "2026-11-30", verdi: "0" })).toEqual({ type: "feil", ugyldige: ["verdi"] });
  });
});
