import { describe, expect, test } from "bun:test";
import { isAllowed } from "./allowlist";

describe("isAllowed", () => {
  test("slipper inn en verifisert e-post som står på hvitelisten", () => {
    expect(isAllowed({ email: "eier@example.com", emailVerified: true }, "eier@example.com")).toBe(true);
  });

  test("leser en kommaseparert liste og ser bort fra mellomrom og store bokstaver", () => {
    const allowlist = " en@example.com , Eier@Example.com ";
    expect(isAllowed({ email: "EIER@example.COM", emailVerified: true }, allowlist)).toBe(true);
    expect(isAllowed({ email: "en@example.com", emailVerified: true }, allowlist)).toBe(true);
  });

  test("avviser en e-post som ikke står på hvitelisten", () => {
    expect(isAllowed({ email: "annen@example.com", emailVerified: true }, "eier@example.com")).toBe(false);
  });

  test("avviser en e-post leverandøren ikke har verifisert, selv om den står på hvitelisten", () => {
    expect(isAllowed({ email: "eier@example.com", emailVerified: false }, "eier@example.com")).toBe(false);
  });

  test("avviser alle når hvitelisten er tom eller mangler", () => {
    expect(isAllowed({ email: "eier@example.com", emailVerified: true }, "")).toBe(false);
    expect(isAllowed({ email: "eier@example.com", emailVerified: true }, undefined)).toBe(false);
    expect(isAllowed({ email: "", emailVerified: true }, " , ")).toBe(false);
  });
});
