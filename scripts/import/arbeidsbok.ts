// Leser xlsx-eksporten av regnearket til rene rutenett. Alt annet i importen
// jobber på rutenettene, så bare denne filen kjenner exceljs.
import ExcelJS from "exceljs";
import type { Celle, Rutenett } from "./rutenett";

const tall2 = (n: number) => String(n).padStart(2, "0");

const datotekst = (d: Date) => `${tall2(d.getUTCDate())}.${tall2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;

/**
 * Én celleverdi fra exceljs som tall, tekst eller null. En formel gir det lagrede
 * resultatet. Google Sheets lagrer ikke resultatet når det er 0, så en formel
 * uten resultat betyr 0.
 */
function tilCelle(verdi: ExcelJS.CellValue): Celle {
  if (verdi === null || verdi === undefined) return null;
  if (typeof verdi === "number" || typeof verdi === "string") return verdi;
  if (typeof verdi === "boolean") return String(verdi);
  if (verdi instanceof Date) return datotekst(verdi);
  if ("formula" in verdi || "sharedFormula" in verdi) {
    const resultat = verdi.result;
    if (resultat === undefined || resultat === null) return 0;
    return typeof resultat === "object" && !(resultat instanceof Date) ? resultat.error : tilCelle(resultat);
  }
  if ("richText" in verdi) return verdi.richText.map((r) => r.text).join("");
  if ("text" in verdi) return typeof verdi.text === "string" ? verdi.text : tilCelle(verdi.text);
  if ("error" in verdi) return verdi.error;
  return null;
}

function tilRutenett(ark: ExcelJS.Worksheet): Rutenett {
  const rader: Rutenett = [];
  ark.eachRow({ includeEmpty: false }, (rad, radnr) => {
    const celler: Celle[] = [];
    rad.eachCell({ includeEmpty: false }, (celle, kolnr) => {
      celler[kolnr - 1] = tilCelle(celle.value);
    });
    rader[radnr - 1] = Array.from(celler, (c) => c ?? null);
  });
  return Array.from(rader, (r) => r ?? []);
}

/** Alle arkene i arbeidsboken, i rekkefølge, som rutenett. */
export async function lesArbeidsbok(fil: ArrayBuffer): Promise<Record<string, Rutenett>> {
  const bok = new ExcelJS.Workbook();
  await bok.xlsx.load(fil);
  return Object.fromEntries(bok.worksheets.map((ark) => [ark.name, tilRutenett(ark)]));
}
