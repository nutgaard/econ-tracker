// Flyten rundt bankadapteren: kobling etter BankID-innlogging og den daglige
// hentingen av saldoer. Lagringen sendes inn, så flyten kan testes uten database.
import { bankstatuser, banksaldoer, tilkoblingsstatus, type Bankkobling } from "@/domain/bank";
import { feilmelding, type Kildestatus } from "@/domain/kurshenting";
import type { SaldoForUtregning } from "@/domain/utregning";
import type { Bankkonto, Sparebank1 } from "./sparebank1";

/** Refresh tokenet i klartekst. Krypteres av lageret. */
export type Banktilkobling = { refreshToken: string; refreshTokenUtloper: Date };

export type Banklager = {
  hentTilkobling(): Promise<Banktilkobling | null>;
  lagreTilkobling(tilkobling: Banktilkobling): Promise<void>;
  /** Kontoene banken oppga, så de kan knyttes til kontoer i appen. */
  lagreBankkontoer(konti: Bankkonto[]): Promise<void>;
  hentKoblinger(): Promise<Bankkobling[]>;
};

/** Bytter koden fra callbacken mot tokenene, lagrer refresh tokenet og kontoene i banken. */
export async function kobleTilBanken(kode: string, bank: Sparebank1, lager: Banklager, naa: Date): Promise<void> {
  const tokener = await bank.vekslKode(kode, naa);
  if (tokener.refreshToken === null) throw new Error("Banken ga ikke et refresh token");
  await lager.lagreTilkobling({ refreshToken: tokener.refreshToken, refreshTokenUtloper: tokener.refreshTokenUtloper });
  await lager.lagreBankkontoer(await bank.hentKonti(tokener.accessToken));
}

export type Bankhentingsresultat = { saldoer: SaldoForUtregning[]; statuser: Kildestatus[] };

const IKKE_KOBLET = "Banken er ikke koblet til. Koble til banken.";
const UTLOPT = "Tilgangen til banken er utløpt. Logg inn med BankID på nytt under Banken.";

/**
 * Fornyer tilgangstokenet, lagrer et nytt refresh token om banken gir et, og
 * henter saldoene for de knyttede kontoene. Alt som går galt, havner i
 * kildestatus for hver bankkonto, så feilen synes i guiden og ikke blir stille.
 */
export async function hentBanksaldoer(bank: Sparebank1, lager: Banklager, naa: Date): Promise<Bankhentingsresultat> {
  const [tilkobling, koblinger] = await Promise.all([lager.hentTilkobling(), lager.hentKoblinger()]);
  const kontoIder = koblinger.map((k) => k.kontoId);
  const feilet = (melding: string): Bankhentingsresultat => ({ saldoer: [], statuser: bankstatuser(kontoIder, melding) });

  const status = tilkoblingsstatus(tilkobling, naa);
  if (status.type === "ikke koblet" || !tilkobling) return feilet(IKKE_KOBLET);
  if (status.type === "utløpt") return feilet(UTLOPT);

  try {
    const tokener = await bank.fornyToken(tilkobling.refreshToken, naa);
    // Lagres før noe annet, så et rotert token ikke går tapt om resten feiler.
    if (tokener.refreshToken !== null) {
      await lager.lagreTilkobling({ refreshToken: tokener.refreshToken, refreshTokenUtloper: tokener.refreshTokenUtloper });
    }
    const konti = await bank.hentKonti(tokener.accessToken);
    await lager.lagreBankkontoer(konti);
    const { saldoer, feil } = banksaldoer(koblinger, konti);
    return { saldoer, statuser: bankstatuser(kontoIder, feil) };
  } catch (grunn) {
    return feilet(feilmelding(grunn));
  }
}
