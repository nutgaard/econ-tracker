import type { Kategori, Kilde } from "./konto";
import type { Kryptokilde } from "./krypto";

/**
 * Hvordan saldoen på en konto fylles ut i månedsavslutningen. Eieren velger den
 * for hver konto, og den er den eneste regelen både utkastet og brukerflaten
 * leser kilden fra (se kildeFor).
 *
 * - manuell: saldoen føres for hånd.
 * - fond: beholdning fra fondstransaksjonene × andelskurs.
 * - krypto: BTC-beholdning × BTC/NOK. Beholdningen hentes eller føres (kryptokilde).
 * - bolig: kjøpesum fremskrevet med boligprisindeksen.
 */
export const KONTOTYPER = ["manuell", "fond", "krypto", "bolig"] as const;
export type Kontotype = (typeof KONTOTYPER)[number];

/** Kontotypen og, for en kryptokonto, hvor beholdningen kommer fra. */
export type Kontotypeoppsett = { kontotype: Kontotype; kryptokilde: Kryptokilde | null };

/** Kilden saldoene på kontoen får: manuell, eller utregnet fra beholdning og kurs. */
export function kildeFor(kontotype: Kontotype): Kilde {
  return kontotype === "manuell" ? "manuell" : "utregnet";
}

/** Kryptokontoer får aldri verdsettelsesrabatt. Regelen gjelder både appen og importkontrollen. */
export function erKryptokonto(konto: { kontotype: Kontotype }): boolean {
  return konto.kontotype === "krypto";
}

/** Ett valg i nedtrekkslisten «Kilde» på en konto. */
export const KILDEVALG = ["manuell", "fond", "krypto-coinbase", "krypto-manuell", "bolig"] as const;
export type Kildevalg = (typeof KILDEVALG)[number];

export const KILDEVALGNAVN: Record<Kildevalg, string> = {
  manuell: "Føres manuelt",
  fond: "Utregnet: fond",
  "krypto-coinbase": "Utregnet: krypto, beholdning fra Coinbase",
  "krypto-manuell": "Utregnet: krypto, beholdning føres",
  bolig: "Utregnet: boligprisindeks",
};

const VALG: Record<Kildevalg, Kontotypeoppsett> = {
  manuell: { kontotype: "manuell", kryptokilde: null },
  fond: { kontotype: "fond", kryptokilde: null },
  "krypto-coinbase": { kontotype: "krypto", kryptokilde: "coinbase" },
  "krypto-manuell": { kontotype: "krypto", kryptokilde: "manuell" },
  bolig: { kontotype: "bolig", kryptokilde: null },
};

/** Valgene en konto i kategorien kan ha. */
export function kildevalgFor(kategori: Kategori): Kildevalg[] {
  if (kategori === "finansielle_investeringer") return ["manuell", "fond", "krypto-coinbase", "krypto-manuell"];
  if (kategori === "bolig") return ["manuell", "bolig"];
  return ["manuell"];
}

export function fraKildevalg(valg: Kildevalg): Kontotypeoppsett {
  return VALG[valg];
}

export function tilKildevalg({ kontotype, kryptokilde }: Kontotypeoppsett): Kildevalg {
  if (kontotype === "krypto") return kryptokilde === "manuell" ? "krypto-manuell" : "krypto-coinbase";
  return kontotype;
}

/** Leser et valg fra skjemaet. Null om det er ukjent eller ikke passer kategorien. */
export function lesKildevalg(verdi: unknown, kategori: Kategori): Kontotypeoppsett | null {
  const valg = kildevalgFor(kategori).find((v) => v === verdi);
  return valg ? fraKildevalg(valg) : null;
}
