import { describe, expect, test } from "bun:test";
import { finnIFil, sjekkes, utenUnntak } from "./sjekk-offentlig";

// Verdiene settes sammen, så denne filen selv ikke slår ut i sjekken.
const isin = "NO" + "0010123456";
const kontonummer = "1234" + ".56." + "78903";

describe("finnIFil", () => {
  test("finner ekte norske ISIN-er og godtar plassholdere", () => {
    expect(finnIFil("a.ts", `const x = "${isin}";`)).toEqual([{ fil: "a.ts", linje: 1, verdi: isin, hva: "norsk ISIN" }]);
    expect(finnIFil("a.ts", `"NO0000000001" "NO0000000042"`)).toEqual([]);
  });

  test("finner kontonumre med og uten punktum", () => {
    expect(finnIFil("a.ts", `\n${kontonummer}`)).toEqual([
      { fil: "a.ts", linje: 2, verdi: kontonummer, hva: "norsk kontonummer" },
    ]);
    expect(finnIFil("a.ts", kontonummer.replaceAll(".", ""))).toHaveLength(1);
  });

  test("lar lengre tall være, som tidsstempler", () => {
    expect(finnIFil("a.json", `"when": 1798111839452`)).toEqual([]);
  });

  test("regneark er aldri lov", () => {
    expect(finnIFil("data/formue.xlsx", "")).toEqual([
      { fil: "data/formue.xlsx", linje: 0, verdi: "data/formue.xlsx", hva: "regneark" },
    ]);
    expect(finnIFil("a.ODS", "")).toHaveLength(1);
  });
});

test("hopper over node_modules, drizzle/meta og låsefiler", () => {
  expect(["node_modules/x/a.js", "drizzle/meta/_journal.json", "bun.lock", "apm.lock.yaml"].filter(sjekkes)).toEqual([]);
  expect(sjekkes("drizzle/0000_init.sql")).toBe(true);
});

test("unntak gjelder bare verdien i filen de er gitt for", () => {
  const funn = [...finnIFil("a.ts", isin), ...finnIFil("b.ts", isin)];
  expect(utenUnntak(funn, [{ fil: "a.ts", verdi: isin, grunn: "offentlig eksempel" }]).map((f) => f.fil)).toEqual(["b.ts"]);
});
