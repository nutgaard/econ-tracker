// Repoet er offentlig. Stopper sporede filer med ekte ISIN-er, kontonumre eller regneark.
// Kjøres i CI: bun scripts/sjekk-offentlig.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Funn = { fil: string; linje: number; verdi: string; hva: string };

/** Unntak for treff som ikke er personlige data. Hvert unntak må ha en grunn. */
export type Unntak = { fil: string; verdi: string; grunn: string };

export const UNNTAK: readonly Unntak[] = [];

const IKKE_SJEKKET = [/^node_modules\//, /^drizzle\/meta\//, /(^|\/)bun\.lock$/, /(^|\/)apm\.lock\.yaml$/];
const REGNEARK = /\.(xlsx|xls|ods)$/i;

const MONSTRE = [
  { hva: "norsk ISIN", regex: /\bNO\d{10}\b/g, plassholder: /^NO00000000\d\d$/ },
  { hva: "norsk kontonummer", regex: /\b\d{4}\.?\d{2}\.?\d{5}\b/g, plassholder: null },
];

export const sjekkes = (fil: string) => !IKKE_SJEKKET.some((r) => r.test(fil));

/** Treff i én fil. Plassholdere som NO0000000001 er lov. */
export function finnIFil(fil: string, innhold: string): Funn[] {
  if (REGNEARK.test(fil)) return [{ fil, linje: 0, verdi: fil, hva: "regneark" }];
  return innhold.split("\n").flatMap((tekst, i) =>
    MONSTRE.flatMap(({ hva, regex, plassholder }) =>
      [...tekst.matchAll(regex)]
        .map((m) => m[0])
        .filter((verdi) => !plassholder?.test(verdi))
        .map((verdi) => ({ fil, linje: i + 1, verdi, hva })),
    ),
  );
}

export const utenUnntak = (funn: readonly Funn[], unntak: readonly Unntak[]) =>
  funn.filter((f) => !unntak.some((u) => u.fil === f.fil && u.verdi === f.verdi));

if (import.meta.main) {
  const rot = join(import.meta.dir, "..");
  const filer = Bun.spawnSync(["git", "ls-files", "-z"], { cwd: rot })
    .stdout.toString()
    .split("\0")
    .filter((f) => f && sjekkes(f));
  const funn = utenUnntak(
    filer.flatMap((fil) => finnIFil(fil, REGNEARK.test(fil) ? "" : readFileSync(join(rot, fil), "utf8"))),
    UNNTAK,
  );
  if (funn.length > 0) {
    console.error(
      "Mulige personlige data i sporede filer (bruk plassholdere, eller legg til et unntak med grunn i UNNTAK):\n" +
        funn.map((f) => `  ${f.fil}:${f.linje} ${f.hva}: ${f.verdi}`).join("\n"),
    );
    process.exit(1);
  }
  console.log(`Ingen personlige data funnet (${filer.length} filer)`);
}
