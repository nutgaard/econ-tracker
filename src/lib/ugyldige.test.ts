import { describe, expect, test } from "bun:test";
import { lesUgyldige, ugyldigeParam } from "./ugyldige";

describe("ugyldige felt i adressen", () => {
  test("feltnavnene kommer uendret tilbake, også med kolon", () => {
    const param = new URLSearchParams(ugyldigeParam(["saldo:4", "indeks:btc-nok"]));
    expect(lesUgyldige(param.get("ugyldig") ?? undefined)).toEqual(new Set(["saldo:4", "indeks:btc-nok"]));
  });

  test("ingen eller tom verdi gir ingen ugyldige felt", () => {
    expect(lesUgyldige(undefined).size).toBe(0);
    expect(lesUgyldige("").size).toBe(0);
  });

  test("en gjentatt parameter leses som én liste", () => {
    expect(lesUgyldige(["dato", "antall"])).toEqual(new Set(["dato", "antall"]));
  });
});
