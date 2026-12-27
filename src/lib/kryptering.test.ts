import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { dekrypter, krypter, lesNokkel } from "./kryptering";

const nokkel = lesNokkel(randomBytes(32).toString("base64"));

describe("krypter og dekrypter", () => {
  test("gir tilbake teksten, og det krypterte inneholder den ikke", () => {
    const kryptert = krypter("hemmelig-token", nokkel);
    expect(kryptert).not.toContain("hemmelig-token");
    expect(dekrypter(kryptert, nokkel)).toBe("hemmelig-token");
  });

  test("samme tekst krypteres ulikt hver gang", () => {
    expect(krypter("token", nokkel)).not.toBe(krypter("token", nokkel));
  });

  test("kaster med feil nøkkel", () => {
    const annen = lesNokkel(randomBytes(32).toString("base64"));
    expect(() => dekrypter(krypter("token", nokkel), annen)).toThrow();
  });

  test("kaster når det krypterte er endret", () => {
    const data = Buffer.from(krypter("token", nokkel).slice("v1:".length), "base64");
    data[14] ^= 1;
    expect(() => dekrypter(`v1:${data.toString("base64")}`, nokkel)).toThrow();
  });
});

describe("lesNokkel", () => {
  test("krever 32 byte i base64", () => {
    expect(() => lesNokkel(undefined)).toThrow(/BANK_TOKEN_KEY/);
    expect(() => lesNokkel(randomBytes(16).toString("base64"))).toThrow(/32 byte/);
  });
});
