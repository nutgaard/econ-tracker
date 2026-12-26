import { describe, expect, test } from "bun:test";
import { euronextKursadapter, lesEuronextCsv } from "./euronext";

const BOM = "﻿";

const fondCsv = [
  `${BOM}"Historical Data"`,
  `"From 2026-11-20 to 2026-12-26"`,
  "NO0000000001.TESTFND",
  `Date;Open;High;Low;Last;Close;"Number of Shares";"Number of Trades";Turnover`,
  "22/12/2026;101.123456;101.123456;101.123456;101.123456;101.123456;0;0;0;",
  "21/12/2026;100.5;100.5;100.5;100.5;100.5;0;0;0;",
  "",
].join("\r\n");

describe("lesEuronextCsv", () => {
  test("leser dato og sluttkurs fra hver rad", () => {
    expect(lesEuronextCsv(fondCsv)).toEqual([
      { dato: "2026-12-22", verdi: 101.123456 },
      { dato: "2026-12-21", verdi: 100.5 },
    ]);
  });

  test("gir ingen kurser når svaret bare har overskrifter (ukjent ticker)", () => {
    const tomt = fondCsv.split("\r\n").slice(0, 4).join("\r\n");
    expect(lesEuronextCsv(tomt)).toEqual([]);
  });

  test("leser kolonnene etter navn og hopper over dager med sluttkurs 0", () => {
    const aksje = [
      `"Historical Data"`,
      `"From 2026-12-20 to 2026-12-26"`,
      "NO0000000002.TEST",
      `Date;Open;High;Low;Last;Close;"Number of Shares";"Number of Trades";Turnover;vwap`,
      "24/12/2026;0.00;0.00;0.00;0.00;0.00;0;0;0;0;",
      "23/12/2026;50;52;49;51;51.5;100;10;5150;51.2;",
    ].join("\n");
    expect(lesEuronextCsv(aksje)).toEqual([{ dato: "2026-12-23", verdi: 51.5 }]);
  });

  test("kaster når svaret ikke ser ut som Euronexts CSV", () => {
    expect(() => lesEuronextCsv("<html>Feil</html>")).toThrow();
  });
});

describe("euronextKursadapter", () => {
  test("henter CSV for perioden med tickeren og leser kursene", async () => {
    const kall: string[] = [];
    const kilde = euronextKursadapter("NO0000000001.TESTFND-WOMF", async (url) => {
      kall.push(String(url));
      return new Response(fondCsv, { status: 200 });
    });
    const kurser = await kilde.hent({ fra: "2026-12-12", til: "2026-12-26" });
    expect(kurser).toHaveLength(2);
    expect(kall).toEqual([
      "https://live.euronext.com/en/ajax/AwlHistoricalPrice/getFullDownloadAjax/NO0000000001.TESTFND-WOMF?format=csv&startdate=2026-12-12&enddate=2026-12-26",
    ]);
  });

  test("avviser en identifikator som ikke er en Euronext-ticker", async () => {
    const kilde = euronextKursadapter("NO0000000001", async () => new Response(fondCsv));
    await expect(kilde.hent({ fra: "2026-12-12", til: "2026-12-26" })).rejects.toThrow(/ticker/);
  });

  test("kaster når Euronext svarer med feilkode", async () => {
    const kilde = euronextKursadapter("NO0000000001.TESTFND-WOMF", async () => new Response("", { status: 503 }));
    await expect(kilde.hent({ fra: "2026-12-12", til: "2026-12-26" })).rejects.toThrow(/503/);
  });
});
