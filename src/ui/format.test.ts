import { describe, expect, test } from "bun:test";
import { formatKroner, formatKronerOgOre } from "./format";

describe("formatKroner", () => {
  test("null og beløp som rundes til null, vises uten minustegn", () => {
    expect(formatKroner(-0)).toBe("0");
    expect(formatKroner(-0.4)).toBe("0");
  });

  test("negative beløp får ekte minustegn", () => {
    expect(formatKroner(-1200)).toBe("−1\u202f200");
  });
});

describe("formatKronerOgOre", () => {
  test("viser alltid to desimaler, med tusenskille og ekte minustegn", () => {
    expect(formatKronerOgOre(-1234.5)).toBe("−1 234,50");
    expect(formatKronerOgOre(30000)).toBe("30 000,00");
    expect(formatKronerOgOre(-0)).toBe("0,00");
  });
});
