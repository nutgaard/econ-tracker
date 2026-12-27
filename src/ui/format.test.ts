import { describe, expect, test } from "bun:test";
import { formatKroner } from "./format";

describe("formatKroner", () => {
  test("null og beløp som rundes til null, vises uten minustegn", () => {
    expect(formatKroner(-0)).toBe("0");
    expect(formatKroner(-0.4)).toBe("0");
  });

  test("negative beløp får ekte minustegn", () => {
    expect(formatKroner(-1200)).toBe("−1\u202f200");
  });
});
