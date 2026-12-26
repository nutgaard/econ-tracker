import { describe, expect, test } from "bun:test";
import { linjegraf, naermesteMaaned } from "./linjegraf";

const maaneder = ["2025-01", "2025-02", "2025-03", "2025-04"];

describe("linjegraf", () => {
  // Bredde 368 gir plottflate x 56–356 og y 10–212 (høyde 240).
  test("et hull løfter pennen: linja brytes og nytt stykke starter etter hullet", () => {
    const { linjer } = linjegraf({
      maaneder,
      serier: [{ nokkel: "a", verdier: [1_000_000, null, 2_000_000, 0] }],
      bredde: 368,
    });
    expect(linjer[0].d).toBe("M256 10L356 212");
    expect(linjer[0].punkter).toEqual([{ x: 56, y: 111 }]);
  });

  test("én måned blir en prikk midt i flata", () => {
    const { linjer } = linjegraf({ maaneder: ["2025-06"], serier: [{ nokkel: "a", verdier: [500_000] }], bredde: 368 });
    expect(linjer[0].d).toBe("");
    expect(linjer[0].punkter).toEqual([{ x: 206, y: 10 }]);
  });

  test("ingen måneder gir ingen linjer, men et rutenett fra 0", () => {
    const { linjer, rutenett } = linjegraf({ maaneder: [], serier: [{ nokkel: "a", verdier: [] }], bredde: 368 });
    expect(linjer).toEqual([{ nokkel: "a", d: "", punkter: [], trend: null }]);
    expect(rutenett[0]).toEqual({ y: 212, etikett: "0" });
  });

  test("rutenettet har pene steg med etikett i millioner", () => {
    const { rutenett } = linjegraf({
      maaneder,
      serier: [{ nokkel: "a", verdier: [-400_000, 1_200_000, 2_900_000, 2_000_000] }],
      bredde: 368,
    });
    expect(rutenett.map((r) => r.etikett)).toEqual(["−1 mill", "0", "1 mill", "2 mill", "3 mill"]);
    expect(rutenett[0].y).toBe(212);
    expect(rutenett[4].y).toBe(10);
  });

  test("små beløp får etikett i kroner", () => {
    const { rutenett } = linjegraf({ maaneder, serier: [{ nokkel: "a", verdier: [0, 4_000, 8_000, 9_000] }], bredde: 368 });
    expect(rutenett.map((r) => r.etikett)).toEqual(["0", "2\u202f000", "4\u202f000", "6\u202f000", "8\u202f000", "10\u202f000"]);
  });

  test("en trendlinje går fra første til siste måned i samme skala som seriene, også over hull", () => {
    const { linjer } = linjegraf({
      maaneder,
      serier: [
        {
          nokkel: "a",
          verdier: [1_000_000, null, 2_000_000, 2_000_000],
          trend: { stigning: 400_000, konstantledd: 1_000_000 },
        },
      ],
      bredde: 368,
    });
    // Skalaen går 0–2 mill: 1 mill i måned 0 og 2,2 mill i måned 3 (over toppen, skalaen utvides ikke).
    expect(linjer[0].trend).toEqual({ fra: { x: 56, y: 111 }, til: { x: 356, y: -10.2 } });
  });

  test("en serie uten trend får ingen trendlinje", () => {
    const { linjer } = linjegraf({
      maaneder,
      serier: [{ nokkel: "a", verdier: [1_000_000, null, 2_000_000, 2_000_000], trend: null }],
      bredde: 368,
    });
    expect(linjer[0].trend).toBeNull();
  });

  test("årsmerker står ved januar", () => {
    const { aarsmerker } = linjegraf({
      maaneder: ["2024-11", "2024-12", "2025-01", "2025-02"],
      serier: [],
      bredde: 368,
    });
    expect(aarsmerker).toEqual([{ x: 256, etikett: "2025" }]);
  });

  test("uten januar får første måned årsmerket, så aksen aldri står uten år", () => {
    const { aarsmerker } = linjegraf({ maaneder: ["2025-03", "2025-04"], serier: [], bredde: 368 });
    expect(aarsmerker).toEqual([{ x: 56, etikett: "2025" }]);
  });
});

describe("naermesteMaaned", () => {
  const geometri = linjegraf({ maaneder, serier: [], bredde: 368 });

  test("gir måneden nærmest pekeren", () => {
    expect(naermesteMaaned(geometri, 56)).toBe(0);
    expect(naermesteMaaned(geometri, 200)).toBe(1);
    expect(naermesteMaaned(geometri, 220)).toBe(2);
  });

  test("klemmer pekeren inn i flata", () => {
    expect(naermesteMaaned(geometri, 0)).toBe(0);
    expect(naermesteMaaned(geometri, 999)).toBe(3);
  });

  test("ingen måneder gir ingen treff", () => {
    expect(naermesteMaaned(linjegraf({ maaneder: [], serier: [], bredde: 368 }), 100)).toBeNull();
  });
});
