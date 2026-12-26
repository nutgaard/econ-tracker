// Felles innlesing for kontroll- og importskriptet: xlsx-fil og oppsettfil fra disk.
import { readFile } from "node:fs/promises";
import { lesArbeidsbok } from "./arbeidsbok";
import { lesOppsett, type Oppsett } from "./oppsett";
import { tolkRegneark } from "./regneark";
import type { Importresultat } from "./importplan";

export async function lesFiler(xlsx: string, oppsettfil: string): Promise<{ oppsett: Oppsett; resultat: Importresultat }> {
  const oppsett = lesOppsett(JSON.parse(await readFile(oppsettfil, "utf8")));
  const fil = await readFile(xlsx);
  const bok = await lesArbeidsbok(fil.buffer.slice(fil.byteOffset, fil.byteOffset + fil.byteLength) as ArrayBuffer);
  return { oppsett, resultat: tolkRegneark(bok, oppsett) };
}

export function bruk(melding: string): never {
  console.error(melding);
  process.exit(2);
}
