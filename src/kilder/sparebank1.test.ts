import { describe, expect, test } from "bun:test";
import {
  fornyelseMedNyttRefreshToken,
  fornyelseUtenRefreshToken,
  kontosvar,
  tokensvar,
  transaksjonssvar,
  ugyldigGrant,
} from "./opptak/sparebank1";
import { autorisasjonsadresse, BanktilgangUgyldig, fraNorsk7bit, sparebank1 } from "./sparebank1";

const oppsett = {
  clientId: "klient-id",
  clientSecret: "klient-hemmelighet",
  redirectUri: "https://tracker.example.com/api/bank/callback",
};

type Kall = { url: string; init?: RequestInit };

/** En henter som svarer med det opptatte svaret og husker kallene. */
function opptak(svar: unknown, status = 200) {
  const kall: Kall[] = [];
  const henter = async (url: string, init?: RequestInit) => {
    kall.push({ url, init });
    return new Response(JSON.stringify(svar), { status, headers: { "content-type": "application/json" } });
  };
  return { kall, bank: sparebank1(oppsett, henter) };
}

const skjema = (k: Kall) => Object.fromEntries(new URLSearchParams(String(k.init?.body)));

describe("autorisasjonsadresse", () => {
  test("sender eieren til bankens innlogging med klienten, banken og tilstanden", () => {
    const url = new URL(autorisasjonsadresse({ ...oppsett, finInst: "fid-eksempel" }, "tilstand-1"));
    expect(url.origin + url.pathname).toBe("https://api.sparebank1.no/oauth/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "klient-id",
      state: "tilstand-1",
      redirect_uri: "https://tracker.example.com/api/bank/callback",
      finInst: "fid-eksempel",
      response_type: "code",
    });
  });
});

describe("vekslKode", () => {
  test("bytter autorisasjonskoden mot tokenene og regner ut når refresh tokenet går ut", async () => {
    const { kall, bank } = opptak(tokensvar);
    const naa = new Date("2026-12-27T10:00:00Z");
    expect(await bank.vekslKode("kode-1", "tilstand-1", naa)).toEqual({
      accessToken: "tilgang-1",
      tilkobling: { refreshToken: "fornyelse-1", refreshTokenUtloper: new Date(naa.getTime() + 31_535_999_000) },
    });
    expect(kall[0].url).toBe("https://api.sparebank1.no/oauth/token");
    expect(kall[0].init?.method).toBe("POST");
    expect(skjema(kall[0])).toEqual({
      grant_type: "authorization_code",
      code: "kode-1",
      state: "tilstand-1",
      client_id: "klient-id",
      client_secret: "klient-hemmelighet",
      redirect_uri: "https://tracker.example.com/api/bank/callback",
    });
  });

  test("en kode banken avviser, gir BanktilgangUgyldig", async () => {
    const { bank } = opptak(ugyldigGrant, 400);
    await expect(bank.vekslKode("gammel", "tilstand-1", new Date())).rejects.toBeInstanceOf(BanktilgangUgyldig);
  });
});

describe("fornyToken", () => {
  const naa = new Date("2026-12-27T05:00:00Z");

  test("gir det nye refresh tokenet og utløpet når banken roterer det", async () => {
    const { kall, bank } = opptak(fornyelseMedNyttRefreshToken);
    expect(await bank.fornyToken("fornyelse-1", naa)).toEqual({
      accessToken: "tilgang-2",
      // Det absolutte utløpet er tidligst, og det er det som gjelder.
      tilkobling: { refreshToken: "fornyelse-2", refreshTokenUtloper: new Date(naa.getTime() + 31_000_000_000) },
    });
    expect(skjema(kall[0])).toEqual({
      grant_type: "refresh_token",
      refresh_token: "fornyelse-1",
      client_id: "klient-id",
      client_secret: "klient-hemmelighet",
    });
  });

  test("uten nytt refresh token gir den bare tilgangstokenet", async () => {
    const { bank } = opptak(fornyelseUtenRefreshToken);
    expect(await bank.fornyToken("fornyelse-1", naa)).toEqual({ accessToken: "tilgang-3", tilkobling: null });
  });

  test("et ugyldig eller utløpt refresh token gir BanktilgangUgyldig", async () => {
    const { bank } = opptak(ugyldigGrant, 400);
    const feil = await bank.fornyToken("utlopt", naa).catch((e: unknown) => e);
    expect(feil).toBeInstanceOf(BanktilgangUgyldig);
    expect(String(feil)).not.toContain("utlopt");
  });

  test("andre feil fra banken kaster med statuskoden", async () => {
    const { bank } = opptak({}, 503);
    await expect(bank.fornyToken("fornyelse-1", naa)).rejects.toThrow(/503/);
  });
});

describe("hentKonti", () => {
  test("henter kontoene med tilgangstokenet og leser saldo og kredittkort", async () => {
    const { kall, bank } = opptak(kontosvar);
    expect(await bank.hentKonti("tilgang-2")).toEqual([
      { nokkel: "nokkel-brukskonto", navn: "Brukskonto", saldo: 12345.67, kredittkort: false },
      { nokkel: "nokkel-sparekonto", navn: "Sparekonto", saldo: 50000, kredittkort: false },
      // Navnet på et kredittkort er det maskerte kortnummeret, så produktnavnet brukes.
      { nokkel: "nokkel-kredittkort", navn: "Eksempelkort", saldo: -2500.5, kredittkort: true },
    ]);
    const url = new URL(kall[0].url);
    expect(url.origin + url.pathname).toBe("https://api.sparebank1.no/personal/banking/accounts");
    expect(url.searchParams.get("includeCreditCardAccounts")).toBe("true");
    const headers = new Headers(kall[0].init?.headers);
    expect(headers.get("authorization")).toBe("Bearer tilgang-2");
    expect(headers.get("accept")).toContain("application/vnd.sparebank1.v5+json");
  });

  test("et avvist tilgangstoken gir BanktilgangUgyldig", async () => {
    const { bank } = opptak({ errors: [{ code: "unauthorized" }] }, 401);
    await expect(bank.hentKonti("tilgang-gammel")).rejects.toBeInstanceOf(BanktilgangUgyldig);
  });

  test("for mange kall gir en egen melding", async () => {
    const { bank } = opptak({}, 429);
    await expect(bank.hentKonti("tilgang-2")).rejects.toThrow(/for mange kall/);
  });

  test("et svar uten kontoliste kaster", async () => {
    const { bank } = opptak({ noe: "annet" });
    await expect(bank.hentKonti("tilgang-2")).rejects.toThrow(/kontoer/);
  });
});

describe("hentTransaksjoner", () => {
  const vindu = { fra: "2026-11-17", til: "2026-12-17" };

  test("henter transaksjonene på kontoen i vinduet og leser de bokførte", async () => {
    const { kall, bank } = opptak(transaksjonssvar);
    expect(await bank.hentTransaksjoner("tilgang-2", "nokkel-brukskonto", vindu)).toEqual([
      {
        bankkonto: "nokkel-brukskonto",
        bankId: "ref-1",
        // 23:30 UTC 30. november er 1. desember i Norge.
        dato: "2026-12-01",
        belop: -45,
        valuta: "NOK",
        tekst: "*1234 30.11 NOK 45.00 KAFFEBAR SENTRUM",
        renTekst: "Kaffebar Sentrum",
        // Uten motkonto er den rensede teksten motparten. Beløpet er i kontoens valuta.
        motpart: "Kaffebar Sentrum",
        motkonto: null,
        typekode: "VARER",
      },
      {
        bankkonto: "nokkel-brukskonto",
        bankId: "ref-2",
        dato: "2026-12-15",
        belop: 30000,
        valuta: "NOK",
        tekst: "Lønn",
        renTekst: "Lønn",
        motpart: "ARBEIDSGIVER PÅ SJØEN AS",
        motkonto: "kontonummer-5",
        typekode: "LØNN",
      },
      {
        bankkonto: "nokkel-brukskonto",
        bankId: "ref-3",
        dato: "2026-12-16",
        belop: -1000,
        valuta: "NOK",
        tekst: "Overføring",
        renTekst: null,
        motpart: null,
        motkonto: null,
        typekode: null,
      },
    ]);
    const url = new URL(kall[0].url);
    expect(url.origin + url.pathname).toBe("https://api.sparebank1.no/personal/banking/transactions");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      accountKey: "nokkel-brukskonto",
      fromDate: "2026-11-17",
      toDate: "2026-12-17",
      source: "ALL",
    });
    const headers = new Headers(kall[0].init?.headers);
    expect(headers.get("authorization")).toBe("Bearer tilgang-2");
    expect(headers.get("accept")).toContain("application/vnd.sparebank1.v1+json");
  });

  test("et avvist tilgangstoken gir BanktilgangUgyldig", async () => {
    const { bank } = opptak({}, 401);
    await expect(bank.hentTransaksjoner("gammel", "nokkel-brukskonto", vindu)).rejects.toBeInstanceOf(BanktilgangUgyldig);
  });

  test("et svar uten transaksjonsliste kaster", async () => {
    const { bank } = opptak({ noe: "annet" });
    await expect(bank.hentTransaksjoner("tilgang-2", "nokkel-brukskonto", vindu)).rejects.toThrow(/transaksjoner/);
  });
});

describe("fraNorsk7bit", () => {
  test("gjør om den gamle 7-bits norske kodingen til æ, ø og å", () => {
    expect(fraNorsk7bit("KV[RNERBY \\STRE ]SEN bl{b|r p}")).toBe("KVÆRNERBY ØSTRE ÅSEN blæbør på");
  });

  test("tekst med ekte æ, ø og å er uendret", () => {
    expect(fraNorsk7bit("Kværnerby Østre Åsen")).toBe("Kværnerby Østre Åsen");
  });
});
