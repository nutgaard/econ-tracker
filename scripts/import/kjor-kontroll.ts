// Lokal kontroll av importen: regner ut alle summer på nytt med appens
// utregningsmodul og sammenligner med regnearket. Skriver ingenting.
//
//   bun scripts/import/kjor-kontroll.ts <eksport.xlsx> <oppsett.json> [--vis-belop]
import { kontroller } from "./kontroll";
import { bruk, lesFiler } from "./les";
import { kontrollrapport } from "./rapport";

const [xlsx, oppsettfil] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!xlsx || !oppsettfil) bruk("Bruk: bun scripts/import/kjor-kontroll.ts <eksport.xlsx> <oppsett.json> [--vis-belop]");

const { oppsett, resultat } = await lesFiler(xlsx, oppsettfil);
if (resultat.type === "feil") {
  console.error(["Regnearket kan ikke importeres:", ...resultat.feil.map((f) => `  ${f}`)].join("\n"));
  process.exit(1);
}
resultat.advarsler.forEach((a) => console.warn(`Advarsel: ${a}`));
const sjekker = kontroller(resultat.plan, oppsett.kryptorabatt);
console.log(kontrollrapport(resultat.plan, sjekker, process.argv.includes("--vis-belop")).join("\n"));
process.exit(sjekker.every((s) => s.ok) ? 0 : 1);
