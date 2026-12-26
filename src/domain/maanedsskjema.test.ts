import { describe, expect, test } from "bun:test";
import { saldorader } from "./maanedsskjema";
import { kontoFor } from "./testdata";
import type { Utkast } from "./utkast";

const utkast: Utkast = {
  maaned: "2026-03",
  sisteVirkedag: "2026-03-31",
  saldoer: [{ kontoId: 2, belop: 500, kilde: "utregnet" }],
  hull: [{ kontoId: 3, type: "mangler transaksjoner" }],
};

describe("saldorader", () => {
  test("en ført saldo står i feltet, og utkastet gjelder der feltet er tomt", () => {
    const rader = saldorader({
      maaned: "2026-03",
      kontoer: [kontoFor(1), kontoFor(2, "finansielle_investeringer", { kontotype: "fond" })],
      lagrede: [{ kontoId: 1, belop: 100, kilde: "manuell", overstyrt: false }],
      utkast,
      andelFor: new Map([[1, 0.2]]),
      mangler: new Set(),
    });
    expect(rader).toEqual([
      { kontoId: 1, fort: { kontoId: 1, belop: 100, kilde: "manuell", overstyrt: false }, automatisk: null, hull: null, andel: 0.2, mangler: false },
      { kontoId: 2, fort: null, automatisk: { kontoId: 2, belop: 500, kilde: "utregnet" }, hull: null, andel: null, mangler: false },
    ]);
  });

  test("en lagret utregnet saldo går foran utkastet, og en overstyrt saldo står i feltet", () => {
    const rader = saldorader({
      maaned: "2026-03",
      kontoer: [kontoFor(2), kontoFor(4)],
      lagrede: [
        { kontoId: 2, belop: 450, kilde: "utregnet", overstyrt: false },
        { kontoId: 4, belop: 80, kilde: "utregnet", overstyrt: true },
      ],
      utkast,
      andelFor: new Map(),
      mangler: new Set(),
    });
    expect(rader.map((r) => [r.fort?.belop ?? null, r.automatisk?.belop ?? null])).toEqual([
      [null, 450],
      [80, null],
    ]);
  });

  test("viser hullet og om kontoen mangler", () => {
    const [rad] = saldorader({ maaned: "2026-03", kontoer: [kontoFor(3)], lagrede: [], utkast, andelFor: new Map(), mangler: new Set([3]) });
    expect(rad.hull).toEqual({ kontoId: 3, type: "mangler transaksjoner" });
    expect(rad.mangler).toBe(true);
  });

  test("tar med kontoer som var åpne i måneden, også før startmåneden, så historikk kan føres bakover", () => {
    const rader = saldorader({
      maaned: "2026-03",
      kontoer: [
        kontoFor(1, "bankinnskudd", { fraMaaned: "2026-06" }),
        kontoFor(2, "bankinnskudd", { avsluttet: "2026-02-10" }),
        kontoFor(3, "bankinnskudd", { avsluttet: "2026-02-10" }),
      ],
      lagrede: [{ kontoId: 3, belop: 1, kilde: "manuell", overstyrt: false }],
      utkast: null,
      andelFor: new Map(),
      mangler: new Set(),
    });
    expect(rader.map((r) => r.kontoId)).toEqual([1, 3]);
  });
});
