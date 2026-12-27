// Koblingen til banken (ADR 0006): oppsettet fra miljøvariablene, om tilgangen
// gjelder, og hvilke saldoer en henting gir for kontoene som er knyttet til banken.
import type { Bankkonto } from "@/kilder/sparebank1";
import { erGjeld, type Kategori } from "./konto";
import type { Kontotype } from "./kontotype";
import type { Kildestatus } from "./kurshenting";
import type { SaldoForUtregning } from "./utregning";

/** Stien banken sender eieren tilbake til. Registrert hos banken og må brukes nøyaktig. */
export const CALLBACK_STI = "/api/bank/callback";

/** Navnet og lenken i kildestatus for bankkontoene. Lenken går til siden der banken kobles til på nytt. */
export const BANKKILDE = { navn: "SpareBank 1", lenke: "/bank" };

export type Bankoppsett = { clientId: string; clientSecret: string; finInst: string; redirectUri: string };

export type LestBankoppsett = { type: "ok"; oppsett: Bankoppsett } | { type: "feil"; feil: string[] };

const NAVN = ["SB1_CLIENT_ID", "SB1_CLIENT_SECRET", "SB1_FIN_INST", "SB1_REDIRECT_URI", "BANK_TOKEN_KEY"] as const;

function erCallbackadresse(verdi: string): boolean {
  try {
    const url = new URL(verdi);
    return (url.protocol === "https:" || url.protocol === "http:") && url.pathname === CALLBACK_STI;
  } catch {
    return false;
  }
}

/**
 * Klienten fra miljøvariablene. Banken gir bare en generisk feilside når noe er
 * galt, så alt sjekkes her før eieren sendes til innloggingen.
 */
export function lesBankoppsett(env: Record<string, string | undefined>): LestBankoppsett {
  const mangler = NAVN.filter((n) => !env[n]?.trim()).map((n) => `${n} mangler`);
  const verdi = (n: (typeof NAVN)[number]) => env[n]?.trim() ?? "";
  const feil = [
    ...mangler,
    ...(verdi("SB1_FIN_INST") && !/^fid-[\w-]+$/.test(verdi("SB1_FIN_INST")) ? ["SB1_FIN_INST må være på formen fid-…"] : []),
    ...(verdi("SB1_REDIRECT_URI") && !erCallbackadresse(verdi("SB1_REDIRECT_URI"))
      ? [`SB1_REDIRECT_URI må være en http(s)-adresse som slutter på ${CALLBACK_STI}`]
      : []),
  ];
  if (feil.length > 0) return { type: "feil", feil };
  return {
    type: "ok",
    oppsett: {
      clientId: verdi("SB1_CLIENT_ID"),
      clientSecret: verdi("SB1_CLIENT_SECRET"),
      finInst: verdi("SB1_FIN_INST"),
      redirectUri: verdi("SB1_REDIRECT_URI"),
    },
  };
}

export type Tilkoblingsstatus =
  | { type: "ikke koblet" }
  | { type: "koblet"; utloper: Date }
  /** Refresh tokenet er utløpt, og eieren må logge inn med BankID på nytt. */
  | { type: "utløpt"; utloper: Date };

export function tilkoblingsstatus(tilkobling: { refreshTokenUtloper: Date } | null, naa: Date): Tilkoblingsstatus {
  if (!tilkobling) return { type: "ikke koblet" };
  const utloper = tilkobling.refreshTokenUtloper;
  return utloper > naa ? { type: "koblet", utloper } : { type: "utløpt", utloper };
}

/** Kredittkortet blir en gjeldskonto, de andre kontoene i banken bankinnskudd. */
export function kategoriForBankkonto({ kredittkort }: { kredittkort: boolean }): Kategori {
  return kredittkort ? "gjeld" : "bankinnskudd";
}

type Kontovalg = { id: number; kategori: Kategori; kontotype: Kontotype; avsluttet: string | null };

/** Kontoene en konto i banken kan knyttes til: åpne, manuelle og med samme kategori. */
export function knyttevalg<K extends Kontovalg>(bankkonto: { kredittkort: boolean }, kontoer: readonly K[]): K[] {
  const kategori = kategoriForBankkonto(bankkonto);
  return kontoer.filter((k) => k.avsluttet === null && k.kontotype === "manuell" && k.kategori === kategori);
}

/** En konto i appen som er knyttet til en konto i banken. */
export type Bankkobling = { kontoId: number; nokkel: string; kategori: Kategori };

export type Bankfeil = { kontoId: number; melding: string };

/**
 * Saldoene en henting gir for de knyttede kontoene. Banken oppgir gjeld som
 * negativ saldo, og appen lagrer gjeld som positivt beløp.
 */
export function banksaldoer(
  koblinger: readonly Bankkobling[],
  konti: readonly Bankkonto[],
): { saldoer: SaldoForUtregning[]; feil: Bankfeil[] } {
  return koblinger.reduce<{ saldoer: SaldoForUtregning[]; feil: Bankfeil[] }>(
    (samlet, { kontoId, nokkel, kategori }) => {
      const konto = konti.find((k) => k.nokkel === nokkel);
      if (!konto) return { ...samlet, feil: [...samlet.feil, { kontoId, melding: "Banken oppga ikke kontoen ved siste henting" }] };
      const belop = erGjeld(kategori) ? -konto.saldo : konto.saldo;
      return { ...samlet, saldoer: [...samlet.saldoer, { kontoId, belop, kilde: "hentet" }] };
    },
    { saldoer: [], feil: [] },
  );
}

/**
 * Kildestatus for de knyttede kontoene etter en henting. En tekst gjelder alle,
 * f.eks. når banken ikke godtok tokenet, så feilen synes og ikke blir stille.
 */
export function bankstatuser(kontoIder: readonly number[], feil: readonly Bankfeil[] | string): Kildestatus[] {
  return kontoIder.map((kontoId) => ({
    maal: { kontoId },
    kilde: BANKKILDE.navn,
    lenke: BANKKILDE.lenke,
    melding: typeof feil === "string" ? feil : (feil.find((f) => f.kontoId === kontoId)?.melding ?? null),
  }));
}

/** Hvorfor koblingen ikke ble gjort. Vises på siden Banken. */
export const BANKFEIL = ["oppsett", "avbrutt", "tilstand", "veksling"] as const;
export type Bankfeilkode = (typeof BANKFEIL)[number];

export type LestCallback = { type: "ok"; kode: string; tilstand: string } | { type: "feil"; feil: Bankfeilkode };

/**
 * Parametrene banken sender tilbake etter innloggingen. Tilstanden må være den
 * som ble sendt til banken (lagret i en informasjonskapsel), ellers kan
 * forespørselen være laget av noen andre.
 */
export function lesCallback(
  parametre: { code: string | null; state: string | null; error: string | null },
  forventetTilstand: string | undefined,
): LestCallback {
  if (!forventetTilstand || parametre.state !== forventetTilstand) return { type: "feil", feil: "tilstand" };
  if (parametre.error || !parametre.code) return { type: "feil", feil: "avbrutt" };
  return { type: "ok", kode: parametre.code, tilstand: forventetTilstand };
}

export function lesBankfeil(verdi: unknown): Bankfeilkode | null {
  return BANKFEIL.find((f) => f === verdi) ?? null;
}

/** Feilmeldingen fra siste henting per konto knyttet til banken. Kontoer uten feil er ikke med. */
export function bankmeldinger(statuser: readonly Kildestatus[]): Map<number, string> {
  return new Map(
    statuser.flatMap((s) =>
      "kontoId" in s.maal && s.kilde === BANKKILDE.navn && s.melding ? [[s.maal.kontoId, s.melding] as const] : [],
    ),
  );
}
