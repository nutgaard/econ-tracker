// Flyten rundt bankadapteren: kobling etter BankID-innlogging og den daglige
// hentingen av saldoer og transaksjoner. Lagringen sendes inn, så flyten kan
// testes uten database.
import { bankstatuser, banksaldoer, tilkoblingsstatus, type Bankkobling } from "@/domain/bank";
import { feilmelding, type Kildestatus } from "@/domain/kurshenting";
import { medNokler, transaksjonsvindu, type Transaksjon } from "@/domain/transaksjon";
import type { SaldoForUtregning } from "@/domain/utregning";
import { datoFor } from "@/lib/tid";
import { BanktilgangUgyldig, type Bankkonto, type Banktilkobling, type Sparebank1 } from "./sparebank1";

export type Banklager = {
  hentTilkobling(): Promise<Banktilkobling | null>;
  lagreTilkobling(tilkobling: Banktilkobling): Promise<void>;
  /** Fjerner en tilgang banken ikke lenger godtar, så siden Banken viser at den må kobles til på nytt. */
  slettTilkobling(): Promise<void>;
  /** Kontoene banken oppga, så de kan knyttes til kontoer i appen. */
  lagreBankkontoer(konti: Bankkonto[]): Promise<void>;
  hentKoblinger(): Promise<Bankkobling[]>;
  /** Etter en ny innlogging hentes all historikken på nytt, så hull fra en utløpt tilgang tettes. */
  glemHistorikk(): Promise<void>;
  /** Nøklene til kontoene i banken der all historikken er hentet. */
  hentHistorikkHentet(): Promise<Set<string>>;
  /**
   * Lagrer transaksjonene med upsert på nøkkelen, så en ny henting aldri gir
   * duplikater. `historikk` merker at all historikken på kontoen nå er hentet.
   */
  lagreTransaksjoner(bankkonto: string, transaksjoner: readonly Transaksjon[], valg: { historikk: boolean }): Promise<void>;
};

export type Transaksjonshenting = { antall: number; feil: string[] };

/**
 * Henter de bokførte transaksjonene på hver konto i banken, én konto av gangen.
 * En konto uten hentet historikk får all historikken, de andre et vindu bakover.
 * En konto som feiler, gir en melding og stopper ikke de andre.
 */
async function hentTransaksjoner(
  bank: Sparebank1,
  accessToken: string,
  konti: readonly Bankkonto[],
  lager: Banklager,
  naa: Date,
): Promise<Transaksjonshenting> {
  const hentet = await lager.hentHistorikkHentet();
  const iDag = datoFor(naa);
  const resultat: Transaksjonshenting = { antall: 0, feil: [] };
  for (const konto of konti) {
    const historikkHentet = hentet.has(konto.nokkel);
    try {
      const vindu = transaksjonsvindu({ historikkHentet }, iDag);
      const transaksjoner = medNokler(await bank.hentTransaksjoner(accessToken, konto.nokkel, vindu));
      await lager.lagreTransaksjoner(konto.nokkel, transaksjoner, { historikk: !historikkHentet });
      resultat.antall += transaksjoner.length;
    } catch (grunn) {
      resultat.feil.push(`Transaksjonene på ${konto.navn} kunne ikke hentes: ${feilmelding(grunn)}`);
    }
  }
  return resultat;
}

/**
 * Bytter koden fra callbacken mot tokenene og lagrer refresh tokenet. Kontoene
 * i banken og all historikken med transaksjoner hentes med en gang. Feiler
 * det, er koblingen likevel gjort, og den daglige jobben henter det som mangler.
 * Gir grunnene da, ellers en tom liste.
 */
export async function kobleTilBanken(
  { kode, tilstand }: { kode: string; tilstand: string },
  bank: Sparebank1,
  lager: Banklager,
  naa: Date,
): Promise<string[]> {
  const { accessToken, tilkobling } = await bank.vekslKode(kode, tilstand, naa);
  if (tilkobling === null) throw new Error("Banken ga ikke et refresh token");
  await lager.lagreTilkobling(tilkobling);
  await lager.glemHistorikk();
  try {
    const konti = await bank.hentKonti(accessToken);
    await lager.lagreBankkontoer(konti);
    return (await hentTransaksjoner(bank, accessToken, konti, lager, naa)).feil;
  } catch (grunn) {
    return [feilmelding(grunn)];
  }
}

export type Bankhentingsresultat = {
  saldoer: SaldoForUtregning[];
  statuser: Kildestatus[];
  /** Grunnen når hele hentingen feilet, også når ingen konto er knyttet ennå. */
  feil: string | null;
  transaksjoner: Transaksjonshenting;
};

const INGEN_TRANSAKSJONER: Transaksjonshenting = { antall: 0, feil: [] };
const INGENTING_HENTET: Bankhentingsresultat = { saldoer: [], statuser: [], feil: null, transaksjoner: INGEN_TRANSAKSJONER };
const IKKE_KOBLET = "Banken er ikke koblet til. Koble til banken.";
const ULESELIG = "Tilgangen til banken kan ikke leses. Er BANK_TOKEN_KEY byttet? Koble til banken på nytt.";
const UTLOPT = "Tilgangen til banken er utløpt. Logg inn med BankID på nytt under Banken.";

/** Resultatet når hele hentingen feilet: grunnen i kildestatus for hver bankkonto. */
export function bankhentingFeilet(kontoIder: readonly number[], melding: string): Bankhentingsresultat {
  return { saldoer: [], statuser: bankstatuser(kontoIder, melding), feil: melding, transaksjoner: INGEN_TRANSAKSJONER };
}

/**
 * Fornyer tilgangstokenet, lagrer et nytt refresh token om banken gir et, og
 * henter saldoene for de knyttede kontoene og transaksjonene på alle kontoene i
 * banken. Alt som går galt, havner i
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
    return kontoIder.length === 0 ? INGENTING_HENTET : bankhentingFeilet(kontoIder, IKKE_KOBLET);
  }
  if (status.type === "utløpt") return bankhentingFeilet(kontoIder, UTLOPT);

  try {
    const tokener = await bank.fornyToken(tilkobling.refreshToken, naa);
    // Lagres før noe annet, så et rotert token ikke går tapt om resten feiler.
    if (tokener.tilkobling) await lager.lagreTilkobling(tokener.tilkobling);
    const konti = await bank.hentKonti(tokener.accessToken);
    await lager.lagreBankkontoer(konti);
    const { saldoer, feil } = banksaldoer(koblinger, konti);
    const transaksjoner = await hentTransaksjoner(bank, tokener.accessToken, konti, lager, naa);
    return { saldoer, statuser: bankstatuser(kontoIder, feil), feil: null, transaksjoner };
  } catch (grunn) {
    if (grunn instanceof BanktilgangUgyldig) await lager.slettTilkobling();
    return bankhentingFeilet(kontoIder, feilmelding(grunn));
  }
}
