import { createPrivateKey, randomBytes, sign } from "node:crypto";
import type { Beholdningsadapter } from "./beholdningsadapter";
import { hentTekst, type Henter } from "./kursadapter";

const base64url = (data: string | Buffer) => Buffer.from(data).toString("base64url");

export type JwtInput = {
  /** «organizations/{org_id}/apiKeys/{key_id}» */
  nokkelnavn: string;
  /** EC-nøkkelen som PEM (SEC1 eller PKCS#8). Linjeskift kan være skrevet som «\n». */
  hemmelighet: string;
  /** «METODE vert/sti», f.eks. «GET api.coinbase.com/api/v3/brokerage/accounts». */
  uri: string;
  /** Sekunder siden epoken. */
  naa: number;
  nonce: string;
};

/**
 * JWT for én forespørsel mot Coinbase App-API-et med en CDP-nøkkel (ES256, gyldig
 * i to minutter). Se docs.cdp.coinbase.com, «API Key Authentication».
 */
export function lagCoinbaseJwt({ nokkelnavn, hemmelighet, uri, naa, nonce }: JwtInput): string {
  const header = base64url(JSON.stringify({ alg: "ES256", typ: "JWT", kid: nokkelnavn, nonce }));
  const claims = base64url(JSON.stringify({ sub: nokkelnavn, iss: "cdp", nbf: naa, exp: naa + 120, uri }));
  const key = createPrivateKey(hemmelighet.replace(/\\n/g, "\n"));
  const signatur = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `${header}.${claims}.${base64url(signatur)}`;
}

/** Avrunder til hele satoshi (8 desimaler), så flyttallsstøy ikke havner i beholdningen. */
const tilSatoshi = (antall: number) => Math.round(antall * 1e8) / 1e8;

type Belop = { value?: unknown };
type Kontoside = {
  accounts?: { currency?: unknown; available_balance?: Belop; hold?: Belop }[];
  has_next?: unknown;
  cursor?: unknown;
};

const tall = (belop: Belop | undefined) => {
  const verdi = Number(belop?.value ?? 0);
  if (!Number.isFinite(verdi)) throw new Error(`Ugyldig beløp fra Coinbase: ${JSON.stringify(belop)}`);
  return verdi;
};

/**
 * Leser én side fra `GET /api/v3/brokerage/accounts`: summen av tilgjengelig og
 * holdt beløp i valutaen, og markøren til neste side (null på siste side).
 */
export function lesKontoside(json: string, valuta: string): { beholdning: number; neste: string | null } {
  const side = JSON.parse(json) as Kontoside;
  if (!Array.isArray(side.accounts)) throw new Error("Svaret fra Coinbase mangler kontoer");
  const beholdning = side.accounts
    .filter((k) => k.currency === valuta)
    .reduce((sum, k) => sum + tall(k.available_balance) + tall(k.hold), 0);
  const neste = side.has_next === true && typeof side.cursor === "string" && side.cursor ? side.cursor : null;
  return { beholdning: tilSatoshi(beholdning), neste };
}

export type CoinbaseOppsett = { nokkelnavn?: string; hemmelighet?: string };

const VERT = "api.coinbase.com";
const STI = "/api/v3/brokerage/accounts";

/**
 * BTC-beholdningen på Coinbase-kontoen, hentet med en CDP-nøkkel (ECDSA, bare
 * lesetilgang). Uten `COINBASE_KEY_NAME` og `COINBASE_KEY_SECRET` feiler den, og
 * beholdningen blir et hull som føres manuelt.
 */
export function coinbaseBeholdning({ nokkelnavn, hemmelighet }: CoinbaseOppsett, henter: Henter): Beholdningsadapter {
  const hentSide = async (nokkel: Required<CoinbaseOppsett>, cursor: string | null) => {
    const jwt = lagCoinbaseJwt({
      ...nokkel,
      uri: `GET ${VERT}${STI}`,
      naa: Math.floor(Date.now() / 1000),
      nonce: randomBytes(16).toString("hex"),
    });
    const url = `https://${VERT}${STI}?limit=250${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    return lesKontoside(await hentTekst(henter, url, { headers: { Authorization: `Bearer ${jwt}` } }), "BTC");
  };

  const hentFra = async (nokkel: Required<CoinbaseOppsett>, cursor: string | null): Promise<number> => {
    const { beholdning, neste } = await hentSide(nokkel, cursor);
    return neste ? tilSatoshi(beholdning + (await hentFra(nokkel, neste))) : beholdning;
  };

  return {
    navn: "Coinbase BTC-beholdning",
    lenke: "https://www.coinbase.com/home",
    async hent() {
      if (!nokkelnavn || !hemmelighet) {
        throw new Error("Henting fra Coinbase er ikke satt opp (COINBASE_KEY_NAME, COINBASE_KEY_SECRET)");
      }
      return hentFra({ nokkelnavn, hemmelighet }, null);
    },
  };
}
