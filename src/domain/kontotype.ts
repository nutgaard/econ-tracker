import type { Kategori, Kilde } from "./konto";
import type { Kryptokilde } from "./krypto";

/**
 * Hvordan saldoen på en konto fylles ut i månedsavslutningen. Eieren velger den
 * for hver konto, og den er den eneste regelen både utkastet og brukerflaten
 * leser kilden fra (se kildeFor).
 *
 * - manuell: saldoen føres for hånd.
 * - bank: saldoen hentes fra banken av den daglige jobben (ADR 0006). Settes når
 *   en konto i banken knyttes til kontoen, ikke i nedtrekkslisten.
 * - fond: beholdning fra fondstransaksjonene × andelskurs.
 * - krypto: BTC-beholdning × BTC/NOK. Beholdningen føres for hånd.
 * - bolig: kjøpesum fremskrevet med boligprisindeksen.
 */
export const KONTOTYPER = ["manuell", "bank", "fond", "krypto", "bolig"] as const;
export type Kontotype = (typeof KONTOTYPER)[number];

/**
 * Kontotypen og, for en kryptokonto, hvor beholdningen kommer fra. Appen skriver
 * bare «manuell»; «coinbase» kan stå på eldre kontoer og leses som en kryptokonto.
 */
export type Kontotypeoppsett = { kontotype: Kontotype; kryptokilde: Kryptokilde | null };

/** Kilden saldoene på kontoen får: manuell, hentet fra banken, eller utregnet fra beholdning og kurs. */
export function kildeFor(kontotype: Kontotype): Kilde {
  if (kontotype === "manuell") return "manuell";
  return kontotype === "bank" ? "hentet" : "utregnet";
}

/** Kryptokontoer får aldri verdsettelsesrabatt. Regelen gjelder både appen og importkontrollen. */
export function erKryptokonto(konto: { kontotype: Kontotype }): boolean {
  return konto.kontotype === "krypto";
}

/** Ett valg i nedtrekkslisten «Kilde» på en konto. */
export const KILDEVALG = ["manuell", "fond", "krypto", "bolig"] as const;
export type Kildevalg = (typeof KILDEVALG)[number];

export const KILDEVALGNAVN: Record<Kildevalg, string> = {
  manuell: "Føres manuelt",
  fond: "Utregnet: fond",
  krypto: "Utregnet: krypto, beholdning føres",
  bolig: "Utregnet: boligprisindeks",
};

const VALG: Record<Kildevalg, Kontotypeoppsett> = {
  manuell: { kontotype: "manuell", kryptokilde: null },
  fond: { kontotype: "fond", kryptokilde: null },
  krypto: { kontotype: "krypto", kryptokilde: "manuell" },
  bolig: { kontotype: "bolig", kryptokilde: null },
};

/** Valgene en konto i kategorien kan ha. */
export function kildevalgFor(kategori: Kategori): Kildevalg[] {
  if (kategori === "finansielle_investeringer") return ["manuell", "fond", "krypto"];
  if (kategori === "bolig") return ["manuell", "bolig"];
  return ["manuell"];
}

export function fraKildevalg(valg: Kildevalg): Kontotypeoppsett {
  return VALG[valg];
}

/** Valget i nedtrekkslisten. En bankkonto har ingen, den knyttes og kobles fra under Banken. */
export function tilKildevalg({ kontotype }: Kontotypeoppsett): Kildevalg | null {
  return kontotype === "bank" ? null : kontotype;
}

/** Leser et valg fra skjemaet. Null om det er ukjent eller ikke passer kategorien. */
export function lesKildevalg(verdi: unknown, kategori: Kategori): Kontotypeoppsett | null {
  const valg = kildevalgFor(kategori).find((v) => v === verdi);
  return valg ? fraKildevalg(valg) : null;
}
