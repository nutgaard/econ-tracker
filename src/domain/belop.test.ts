import { describe, expect, test } from "bun:test";
import { lesBelop } from "./belop";

describe("lesBelop", () => {
  test.each([
    { inn: "12500", ut: 12_500 },
    { inn: "12 500", ut: 12_500 },
    { inn: "12 500,50", ut: 12_500.5 },
    { inn: "1.5", ut: 1.5 },
    { inn: " 0 ", ut: 0 },
    { inn: "-300", ut: -300 },
    { inn: "−300", ut: -300 },
  ])("leser «$inn» som $ut", ({ inn, ut }) => {
    expect(lesBelop(inn)).toEqual({ type: "belop", belop: ut });
  });

  test("tomt felt betyr ingen saldo", () => {
    expect(lesBelop("")).toEqual({ type: "tom" });
    expect(lesBelop("   ")).toEqual({ type: "tom" });
  });

  test.each(["abc", "12,5,0", "1e5", "12 kr"])("avviser «%s»", (inn) => {
    expect(lesBelop(inn)).toEqual({ type: "ugyldig" });
  });
});
