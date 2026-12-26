import { describe, expect, test } from "bun:test";
import ExcelJS from "exceljs";
import { lesArbeidsbok } from "./arbeidsbok";

async function xlsx(fyll: (wb: ExcelJS.Workbook) => void): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  fyll(wb);
  const buffer = await wb.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}

describe("lesArbeidsbok", () => {
  test("gir hvert ark som rutenett med tall, tekst og tomme celler", async () => {
    const fil = await xlsx((wb) => {
      const ark = wb.addWorksheet("2030");
      ark.getCell("A1").value = "Brukskonto";
      ark.getCell("C1").value = 1200;
      ark.getCell("B2").value = { text: "Lenke", hyperlink: "https://example.com" };
      wb.addWorksheet("Fond").getCell("A1").value = "03.02.2030";
    });
    const bok = await lesArbeidsbok(fil);
    expect(Object.keys(bok)).toEqual(["2030", "Fond"]);
    expect(bok["2030"]).toEqual([
      ["Brukskonto", null, 1200],
      [null, "Lenke"],
    ]);
  });

  test("en formel gir det lagrede resultatet, og et manglende resultat betyr 0", async () => {
    const fil = await xlsx((wb) => {
      const ark = wb.addWorksheet("2030");
      ark.getCell("A1").value = { formula: "B1*2", result: 84 } as ExcelJS.CellFormulaValue;
      ark.getCell("B1").value = { formula: "C1", result: undefined } as unknown as ExcelJS.CellFormulaValue;
    });
    expect((await lesArbeidsbok(fil))["2030"]).toEqual([[84, 0]]);
  });

  test("en dato blir tekst på formen DD.MM.ÅÅÅÅ", async () => {
    const fil = await xlsx((wb) => {
      wb.addWorksheet("Fond").getCell("A1").value = new Date(Date.UTC(2030, 1, 3));
    });
    expect((await lesArbeidsbok(fil))["Fond"]).toEqual([["03.02.2030"]]);
  });
});
