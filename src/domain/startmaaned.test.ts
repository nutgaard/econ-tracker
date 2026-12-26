import { describe, expect, test } from "bun:test";
import { startmaaned } from "./startmaaned";

describe("startmaaned", () => {
  test("en importert konto gjelder fra første saldo, selv om den ble opprettet senere", () => {
    expect(startmaaned("2026-12", "2020-01")).toBe("2020-01");
  });

  test("en ny konto uten saldo gjelder fra måneden den ble opprettet", () => {
    expect(startmaaned("2026-03", null)).toBe("2026-03");
  });

  test("en konto som fikk første saldo etter at den ble opprettet, gjelder fra opprettelsen", () => {
    expect(startmaaned("2026-03", "2026-06")).toBe("2026-03");
  });
});
