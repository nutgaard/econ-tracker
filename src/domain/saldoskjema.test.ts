import { describe, expect, test } from "bun:test";
import { lesSaldofeltnavn, lesSaldoskjema, saldofeltnavn } from "./saldoskjema";

describe("saldofeltnavn", () => {
  test("feltnavnet leses tilbake til kontoen", () => {
    expect(lesSaldofeltnavn(saldofeltnavn(4))).toBe(4);
  });

  test.each(["saldo:", "saldo:x", "saldo:0", "beholdning:4", "saldo-4"])("«%s» er ikke et saldofelt", (navn) => {
    expect(lesSaldofeltnavn(navn)).toBeNull();
  });
});

describe("lesSaldoskjema", () => {
  const felt = (kontoId: number, tekst: string) => [saldofeltnavn(kontoId), tekst] as const;

  test("utfylte felt lagres som manuelle saldoer, og et tomt felt fjerner en ført saldo", () => {
    expect(lesSaldoskjema([felt(1, "12 000"), felt(2, "")], new Set([2]))).toEqual({
      type: "ok",
      endringer: [
        { kontoId: 1, type: "lagre", belop: 12_000, kilde: "manuell" },
        { kontoId: 2, type: "fjern" },
      ],
    });
  });

  test("et tomt felt uten ført saldo lar en utregnet saldo stå", () => {
    expect(lesSaldoskjema([felt(3, "")], new Set())).toEqual({ type: "ok", endringer: [] });
  });

  test("andre felt hoppes over", () => {
    expect(lesSaldoskjema([["$ACTION_ID", "abc"], felt(1, "5")], new Set())).toEqual({
      type: "ok",
      endringer: [{ kontoId: 1, type: "lagre", belop: 5, kilde: "manuell" }],
    });
  });

  test("ugyldige felt gir feil med feltnavnet, og ingenting lagres", () => {
    expect(lesSaldoskjema([felt(1, "12 000"), felt(2, "mye")], new Set())).toEqual({
      type: "feil",
      ugyldige: ["saldo:2"],
    });
  });
});
