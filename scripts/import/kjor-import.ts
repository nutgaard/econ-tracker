// Engangsimport av historikken fra regnearket (ADR 0002). Kjører kontrollen
// først og skriver ingenting om en sum avviker fra arket.
//
//   DATABASE_URL=... bun scripts/import/kjor-import.ts <eksport.xlsx> <oppsett.json>
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "../../src/db/schema";
import { kontroller } from "./kontroll";
import { bruk, lesFiler } from "./les";
import { kontrollrapport } from "./rapport";
import { skrivImport } from "./skriv";

const [xlsx, oppsettfil] = process.argv.slice(2);
if (!xlsx || !oppsettfil) bruk("Bruk: DATABASE_URL=... bun scripts/import/kjor-import.ts <eksport.xlsx> <oppsett.json>");
const url = process.env.DATABASE_URL;
if (!url) bruk("DATABASE_URL mangler");

const { oppsett, resultat } = await lesFiler(xlsx, oppsettfil);
if (resultat.type === "feil") {
  console.error(["Regnearket kan ikke importeres:", ...resultat.feil.map((f) => `  ${f}`)].join("\n"));
  process.exit(1);
}
resultat.advarsler.forEach((a) => console.warn(`Advarsel: ${a}`));
const sjekker = kontroller(resultat.plan, oppsett.kryptorabatt);
console.log(kontrollrapport(resultat.plan, sjekker, false).join("\n"));
if (!sjekker.every((s) => s.ok)) {
  console.error("Kontrollen feilet, så ingenting er importert. Se detaljene med kjor-kontroll.ts --vis-belop.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
  const opptelling = await skrivImport(drizzle(pool, { schema }), resultat.plan);
  console.log(
    `Importert: ${opptelling.nyeKontoer} nye kontoer, ${opptelling.saldoer} saldoer, ` +
      `${opptelling.formuesverdier} formuesverdier, ${opptelling.verdsettelsesrabatter} verdsettelsesrabatter, ` +
      `${opptelling.nyeFondstransaksjoner} nye fondstransaksjoner`,
  );
} finally {
  await pool.end();
}
