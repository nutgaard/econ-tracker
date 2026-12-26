// Stopper destruktive migreringer (DROP) som ikke er merket som bevisste.
// Kjøres i CI: bun scripts/sjekk-migreringer.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Migreringer til og med denne er kjørt i produksjon før sjekken kom. */
const SISTE_UTEN_SJEKK = 10;

const DROP = /\bDROP\s+(TABLE|COLUMN|TYPE|CONSTRAINT)\b/i;
const BEVISST = /^--\s*bevisst:\s*\S/;

/** Nummeret foran migreringsfilen, f.eks. 11 for «0011_navn.sql». */
export const migreringsnummer = (filnavn: string): number | null => {
  const treff = /^(\d{4})_.*\.sql$/.exec(filnavn);
  return treff ? Number(treff[1]) : null;
};

/**
 * Setningene i en migrering som dropper noe uten en `-- bevisst: <grunn>`-kommentar
 * rett foran. Setningene skilles med drizzles `--> statement-breakpoint`.
 */
export function umerkedeDrop(sql: string): string[] {
  return sql.split("--> statement-breakpoint").flatMap((setning) => {
    const linjer = setning.split("\n").map((l) => l.trim()).filter(Boolean);
    const erKommentar = (l: string) => l.startsWith("--");
    const kode = linjer.filter((l) => !erKommentar(l)).join(" ");
    const kommentarerForan = linjer.slice(0, linjer.findIndex((l) => !erKommentar(l)));
    if (!DROP.test(kode)) return [];
    return kommentarerForan.some((l) => BEVISST.test(l)) ? [] : [kode];
  });
}

/** Feilmeldinger for alle migreringer nyere enn SISTE_UTEN_SJEKK. */
export function sjekkMigreringer(filer: readonly { navn: string; sql: string }[]): string[] {
  return filer
    .filter((f) => (migreringsnummer(f.navn) ?? 0) > SISTE_UTEN_SJEKK)
    .flatMap((f) => umerkedeDrop(f.sql).map((setning) => `${f.navn}: ${setning}`));
}

if (import.meta.main) {
  const mappe = join(import.meta.dir, "../drizzle");
  const filer = readdirSync(mappe)
    .filter((navn) => navn.endsWith(".sql"))
    .map((navn) => ({ navn, sql: readFileSync(join(mappe, navn), "utf8") }));
  const feil = sjekkMigreringer(filer);
  if (feil.length > 0) {
    console.error("DROP uten «-- bevisst: <grunn>» rett foran:\n" + feil.map((f) => `  ${f}`).join("\n"));
    process.exit(1);
  }
  console.log(`Migreringene er i orden (${filer.length} filer)`);
}
