// Flyten rundt bankadapteren: kobling etter BankID-innlogging og den daglige
// hentingen av saldoer. Lagringen sendes inn, så flyten kan testes uten database.
import { bankstatuser, banksaldoer, tilkoblingsstatus, type Bankkobling } from "@/domain/bank";
import { feilmelding, type Kildestatus } from "@/domain/kurshenting";
import type { SaldoForUtregning } from "@/domain/utregning";
import { BanktilgangUgyldig, type Bankkonto, type Banktilkobling, type Sparebank1 } from "./sparebank1";

export type Banklager = {
  hentTilkobling(): Promise<Banktilkobling | null>;
  lagreTilkobling(tilkobling: Banktilkobling): Promise<void>;
  /** Fjerner en tilgang banken ikke lenger godtar, så siden Banken viser at den må kobles til på nytt. */
  slettTilkobling(): Promise<void>;
  /** Kontoene banken oppga, så de kan knyttes til kontoer i appen. */
  lagreBankkontoer(konti: Bankkonto[]): Promise<void>;
  hentKoblinger(): Promise<Bankkobling[]>;
};

/**
 * Bytter koden fra callbacken mot tokenene og lagrer refresh tokenet. Kontoene
 * i banken hentes med en gang. Feiler det, er koblingen likevel gjort, og den
 * daglige jobben henter dem. Gir grunnen da, ellers null.
 */
export async function kobleTilBanken(
  { kode, tilstand }: { kode: string; tilstand: string },
  bank: Sparebank1,
  lager: Banklager,
  naa: Date,
): Promise<string | null> {
  const { accessToken, tilkobling } = await bank.vekslKode(kode, tilstand, naa);
  if (tilkobling === null) throw new Error("Banken ga ikke et refresh token");
  await lager.lagreTilkobling(tilkobling);
  try {
    await lager.lagreBankkontoer(await bank.hentKonti(accessToken));
    return null;
  } catch (grunn) {
    return feilmelding(grunn);
  }
}

export type Bankhentingsresultat = {
  saldoer: SaldoForUtregning[];
  statuser: Kildestatus[];
  /** Grunnen når hele hentingen feilet, også når ingen konto er knyttet ennå. */
  feil: string | null;
};

const IKKE_KOBLET = "Banken er ikke koblet til. Koble til banken.";
const ULESELIG = "Tilgangen til banken kan ikke leses. Er BANK_TOKEN_KEY byttet? Koble til banken på nytt.";
const UTLOPT = "Tilgangen til banken er utløpt. Logg inn med BankID på nytt under Banken.";

/** Resultatet når hele hentingen feilet: grunnen i kildestatus for hver bankkonto. */
export function bankhentingFeilet(kontoIder: readonly number[], melding: string): Bankhentingsresultat {
  return { saldoer: [], statuser: bankstatuser(kontoIder, melding), feil: melding };
}

/**
 * Fornyer tilgangstokenet, lagrer et nytt refresh token om banken gir et, og
 * henter saldoene for de knyttede kontoene. Alt som går galt, havner i
 * kildestatus for hver bankkonto, så feilen synes i guiden og ikke blir stille.
 * En tilgang banken avviser, slettes, så siden Banken ber om ny innlogging.
 */
export async function hentBanksaldoer(bank: Sparebank1, lager: Banklager, naa: Date): Promise<Bankhentingsresultat> {
  const koblinger = await lager.hentKoblinger();
  const kontoIder = koblinger.map((k) => k.kontoId);
  let tilkobling: Banktilkobling | null;
  try {
    tilkobling = await lager.hentTilkobling();
  } catch {
    // Feil nøkkel eller endret innhold. Resten av den daglige jobben skal likevel kjøre.
    return bankhentingFeilet(kontoIder, ULESELIG);
  }
  const status = tilkoblingsstatus(tilkobling, naa);
  if (status.type === "ikke koblet" || !tilkobling) {
    return kontoIder.length === 0 ? { saldoer: [], statuser: [], feil: null } : bankhentingFeilet(kontoIder, IKKE_KOBLET);
  }
  if (status.type === "utløpt") return bankhentingFeilet(kontoIder, UTLOPT);

  try {
    const tokener = await bank.fornyToken(tilkobling.refreshToken, naa);
    // Lagres før noe annet, så et rotert token ikke går tapt om resten feiler.
    if (tokener.tilkobling) await lager.lagreTilkobling(tokener.tilkobling);
    const konti = await bank.hentKonti(tokener.accessToken);
    await lager.lagreBankkontoer(konti);
    const { saldoer, feil } = banksaldoer(koblinger, konti);
    return { saldoer, statuser: bankstatuser(kontoIder, feil), feil: null };
  } catch (grunn) {
    if (grunn instanceof BanktilgangUgyldig) await lager.slettTilkobling();
    return bankhentingFeilet(kontoIder, feilmelding(grunn));
  }
}
