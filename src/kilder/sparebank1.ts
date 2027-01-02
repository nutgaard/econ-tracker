// Adapter for SpareBank 1s API for privatkunder, «Personlig klient» (ADR 0006).
// Tokenene kan også flytte penger: adapteren bruker bare lese-API-ene, og ingen
// feilmelding herfra inneholder et token eller svaret fra banken.
import type { Banktransaksjon } from "@/domain/transaksjon";
import { datoFor } from "@/lib/tid";
import type { Henter, Periode } from "./kursadapter";

// Adressene og formatet følger utviklerportalen (OAuth-veiledningen og Accounts v5).
const AUTORISERING_URL = "https://api.sparebank1.no/oauth/authorize";
const TOKEN_URL = "https://api.sparebank1.no/oauth/token";
// Kredittkort er ikke med uten at det bes om. Kan de ikke hentes, utelates de uten feil.
const KONTO_URL = "https://api.sparebank1.no/personal/banking/accounts?includeCreditCardAccounts=true";
const MEDIETYPE = "application/vnd.sparebank1.v5+json; charset=utf-8";
// Transactions v1. Kilden ALL gir både de nyeste (RECENT) og de eldre (HISTORIC).
const TRANSAKSJON_URL = "https://api.sparebank1.no/personal/banking/transactions";
const TRANSAKSJON_MEDIETYPE = "application/vnd.sparebank1.v1+json; charset=utf-8";

/** Når banken ikke oppgir levetiden: 365 dager, ifølge utviklerportalen. */
const STANDARD_LEVETID_S = 365 * 24 * 60 * 60;

/** Klienten registrert hos banken. Adressen må være nøyaktig den som er registrert. */
export type Sparebank1Oppsett = { clientId: string; clientSecret: string; redirectUri: string };

/** Refresh tokenet i klartekst og når det går ut. Krypteres før det lagres. */
export type Banktilkobling = { refreshToken: string; refreshTokenUtloper: Date };

/** Tokenene fra en veksling eller fornyelse. Tilkoblingen er null når banken ikke ga et nytt refresh token. */
export type Banktokener = { accessToken: string; tilkobling: Banktilkobling | null };

/** En konto slik banken oppgir den. Saldoen er i NOK, og gjeld er negativ. */
export type Bankkonto = { nokkel: string; navn: string; saldo: number; kredittkort: boolean };

/** Banken godtar ikke tokenet: det er ugyldig eller utløpt, og eieren må koble til på nytt. */
export class BanktilgangUgyldig extends Error {
  constructor() {
    super("Banken godtar ikke tilgangen. Koble til banken på nytt.");
    this.name = "BanktilgangUgyldig";
  }
}

/** Bankens BankID-innlogging. Banken sender eieren tilbake til redirectUri med kode og tilstand. */
export function autorisasjonsadresse(
  { clientId, redirectUri, finInst }: { clientId: string; redirectUri: string; finInst: string },
  tilstand: string,
): string {
  const parametre = new URLSearchParams({
    client_id: clientId,
    state: tilstand,
    redirect_uri: redirectUri,
    finInst,
    response_type: "code",
  });
  return `${AUTORISERING_URL}?${parametre}`;
}

type Tokensvar = {
  access_token?: unknown;
  refresh_token?: unknown;
  refresh_token_expires_in?: unknown;
  refresh_token_absolute_expires_in?: unknown;
};

async function sjekkSvar(svar: Response, ugyldig: (status: number) => boolean): Promise<unknown> {
  if (ugyldig(svar.status)) throw new BanktilgangUgyldig();
  if (svar.status === 429) throw new Error("Banken avviste kallet: for mange kall (429)");
  if (!svar.ok) throw new Error(`Banken svarte ${svar.status}`);
  return svar.json();
}

/** Det tidligste av de oppgitte utløpene for refresh tokenet. */
function utloper(svar: Tokensvar, naa: Date): Date {
  const sekunder = [svar.refresh_token_expires_in, svar.refresh_token_absolute_expires_in].filter(
    (s): s is number => typeof s === "number" && s > 0,
  );
  return new Date(naa.getTime() + (sekunder.length ? Math.min(...sekunder) : STANDARD_LEVETID_S) * 1000);
}

function lesTokener(json: unknown, naa: Date): Banktokener {
  const svar = json as Tokensvar;
  if (typeof svar.access_token !== "string") throw new Error("Svaret fra banken mangler tilgangstoken");
  if (typeof svar.refresh_token !== "string") return { accessToken: svar.access_token, tilkobling: null };
  return {
    accessToken: svar.access_token,
    tilkobling: { refreshToken: svar.refresh_token, refreshTokenUtloper: utloper(svar, naa) },
  };
}

type Kontosvar = {
  key?: unknown;
  name?: unknown;
  description?: unknown;
  balance?: unknown;
  currencyCode?: unknown;
  type?: unknown;
};

const tekst = (verdi: unknown) => (typeof verdi === "string" && verdi.trim() ? verdi : null);

/** Kontoene i NOK. Andre valutaer hoppes over, saldoen der kan ikke legges sammen med resten. */
export function lesKonti(json: unknown): Bankkonto[] {
  const konti = (json as { accounts?: unknown }).accounts;
  if (!Array.isArray(konti)) throw new Error("Svaret fra banken mangler kontoer");
  return (konti as Kontosvar[]).flatMap((k) => {
    const saldo = Number(k.balance);
    if (typeof k.key !== "string" || k.currencyCode !== "NOK" || !Number.isFinite(saldo)) return [];
    const kredittkort = k.type === "CREDITCARD";
    // For et kredittkort er navnet det maskerte kortnummeret og beskrivelsen produktnavnet.
    const navn = (kredittkort ? tekst(k.description) : null) ?? tekst(k.name) ?? k.key;
    return [{ nokkel: k.key, navn, saldo, kredittkort }];
  });
}

type Transaksjonssvar = {
  nonUniqueId?: unknown;
  description?: unknown;
  cleanedDescription?: unknown;
  amount?: unknown;
  accountCurrency?: unknown;
  date?: unknown;
  typeCode?: unknown;
  currencyCode?: unknown;
  bookingStatus?: unknown;
  remoteAccountName?: unknown;
  remoteAccountNumber?: unknown;
};

const NORSK_7BIT: Record<string, string> = { "[": "Æ", "\\": "Ø", "]": "Å", "{": "æ", "|": "ø", "}": "å" };

/**
 * Den gamle 7-bits norske kodingen (ISO 646-NO), der [ \ ] { | } står for
 * Æ Ø Å æ ø å. Banken bruker den i navnet på motkontoen.
 */
export function fraNorsk7bit(verdi: string): string {
  return verdi.replace(/[[\\\]{|}]/g, (tegn) => NORSK_7BIT[tegn]);
}

function lesMotpart(verdi: unknown): string | null {
  const navn = tekst(verdi);
  return navn && fraNorsk7bit(navn);
}

/** De bokførte transaksjonene. Reserverte tas ikke med, de kan endre seg før de bokføres. */
export function lesTransaksjoner(json: unknown, bankkonto: string): Banktransaksjon[] {
  const transaksjoner = (json as { transactions?: unknown }).transactions;
  if (!Array.isArray(transaksjoner)) throw new Error("Svaret fra banken mangler transaksjoner");
  return (transaksjoner as Transaksjonssvar[]).flatMap((t) => {
    const belop = Number(t.amount);
    if (t.bookingStatus !== "BOOKED" || typeof t.date !== "number" || !Number.isFinite(belop)) return [];
    // Bare den rå teksten: den inngår i nøkkelen og må være den samme ved hver henting.
    const beskrivelse = tekst(t.description) ?? "";
    return [
      {
        bankkonto,
        bankId: tekst(t.nonUniqueId),
        dato: datoFor(new Date(t.date)),
        belop,
        // `amount` er i kontoens valuta. `currencyCode` er valutaen kjøpet ble gjort i.
        valuta: tekst(t.accountCurrency) ?? "NOK",
        tekst: beskrivelse,
        renTekst: tekst(t.cleanedDescription),
        // Banken oppgir ikke brukerstedet for seg. Uten motkonto er den rensede teksten det nærmeste.
        motpart: lesMotpart(t.remoteAccountName) ?? tekst(t.cleanedDescription),
        motkonto: tekst(t.remoteAccountNumber),
        typekode: tekst(t.typeCode),
      },
    ];
  });
}

/** `fetch` sendes inn, så adapteren kan testes med opptatte svar. */
export function sparebank1({ clientId, clientSecret, redirectUri }: Sparebank1Oppsett, henter: Henter) {
  async function token(felt: Record<string, string>, naa: Date): Promise<Banktokener> {
    const svar = await henter(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({ ...felt, client_id: clientId, client_secret: clientSecret }).toString(),
    });
    // OAuth svarer 400 (invalid_grant) eller 401 på en kode eller et token som ikke gjelder.
    return lesTokener(await sjekkSvar(svar, (s) => s === 400 || s === 401), naa);
  }

  /** Et lesekall med tilgangstokenet. 401 betyr at banken ikke godtar det. */
  async function les(url: string, accessToken: string, medietype: string): Promise<unknown> {
    const svar = await henter(url, { headers: { authorization: `Bearer ${accessToken}`, accept: medietype } });
    return sjekkSvar(svar, (s) => s === 401);
  }

  return {
    /** Bytter autorisasjonskoden fra callbacken mot tokenene. Koden gjelder i to minutter. */
    async vekslKode(kode: string, tilstand: string, naa: Date): Promise<Banktokener> {
      return token({ grant_type: "authorization_code", code: kode, state: tilstand, redirect_uri: redirectUri }, naa);
    },

    /** Et nytt tilgangstoken (10 minutter), og et nytt refresh token om banken roterer det. */
    async fornyToken(refreshToken: string, naa: Date): Promise<Banktokener> {
      return token({ grant_type: "refresh_token", refresh_token: refreshToken }, naa);
    },

    async hentKonti(accessToken: string): Promise<Bankkonto[]> {
      return lesKonti(await les(KONTO_URL, accessToken, MEDIETYPE));
    },

    /** De bokførte transaksjonene på én konto, fra og med `fra` til og med `til`. */
    async hentTransaksjoner(accessToken: string, bankkonto: string, { fra, til }: Periode): Promise<Banktransaksjon[]> {
      const parametre = new URLSearchParams({ accountKey: bankkonto, fromDate: fra, toDate: til, source: "ALL" });
      return lesTransaksjoner(await les(`${TRANSAKSJON_URL}?${parametre}`, accessToken, TRANSAKSJON_MEDIETYPE), bankkonto);
    },
  };
}

export type Sparebank1 = ReturnType<typeof sparebank1>;
