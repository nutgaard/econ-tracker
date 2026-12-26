import { describe, expect, test } from "bun:test";
import { lesSaldoskjema } from "./saldoskjema";

describe("lesSaldoskjema", () => {
  test("utfylte felt lagres som manuelle saldoer, og tomme felt fjerner saldoen", () => {
    expect(lesSaldoskjema([{ kontoId: 1, tekst: "12 000" }, { kontoId: 2, tekst: "" }])).toEqual({
      type: "ok",
      endringer: [
        { kontoId: 1, type: "lagre", belop: 12_000, kilde: "manuell" },
        { kontoId: 2, type: "fjern" },
      ],
    });
  });

  test("ugyldige felt gir feil, og ingenting lagres", () => {
    expect(lesSaldoskjema([{ kontoId: 1, tekst: "12 000" }, { kontoId: 2, tekst: "mye" }])).toEqual({
      type: "feil",
      ugyldige: [2],
    });
  });
});
