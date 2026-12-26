import { describe, expect, test } from "bun:test";
import { generateKeyPairSync, verify } from "node:crypto";
import { coinbaseBeholdning, lagCoinbaseJwt, lesKontoside } from "./coinbaseBeholdning";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const hemmelighet = privateKey.export({ type: "sec1", format: "pem" }).toString();
const nokkelnavn = "organizations/org-eksempel/apiKeys/nokkel-eksempel";

const del = (token: string, i: number) => JSON.parse(Buffer.from(token.split(".")[i], "base64url").toString());

describe("lagCoinbaseJwt", () => {
  const token = lagCoinbaseJwt({
    nokkelnavn,
    hemmelighet,
    uri: "GET api.coinbase.com/api/v3/brokerage/accounts",
    naa: 1_800_000_000,
    nonce: "0123456789abcdef0123456789abcdef",
  });

  test("har ES256-header med nøkkelnavnet som kid og nonce", () => {
    expect(del(token, 0)).toEqual({
      alg: "ES256",
      typ: "JWT",
      kid: nokkelnavn,
      nonce: "0123456789abcdef0123456789abcdef",
    });
  });

  test("gjelder i to minutter for akkurat denne forespørselen", () => {
    expect(del(token, 1)).toEqual({
      sub: nokkelnavn,
      iss: "cdp",
      nbf: 1_800_000_000,
      exp: 1_800_000_120,
      uri: "GET api.coinbase.com/api/v3/brokerage/accounts",
    });
  });

  test("er signert med nøkkelen (ECDSA P-256, r||s)", () => {
    const [header, claims, signatur] = token.split(".");
    const gyldig = verify(
      "sha256",
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signatur, "base64url"),
    );
    expect(gyldig).toBe(true);
  });

  test("tåler at linjeskiftene i hemmeligheten er skrevet som \\n", () => {
    const escapet = hemmelighet.replace(/\n/g, "\\n");
    expect(() =>
      lagCoinbaseJwt({ nokkelnavn, hemmelighet: escapet, uri: "GET x/y", naa: 0, nonce: "00" }),
    ).not.toThrow();
  });
});

const konto = (currency: string, available: string, hold: string) => ({
  uuid: `uuid-${currency}`,
  currency,
  available_balance: { value: available, currency },
  hold: { value: hold, currency },
});

describe("lesKontoside", () => {
  test("summerer tilgjengelig og holdt BTC, og gir markøren til neste side", () => {
    const side = JSON.stringify({
      accounts: [konto("BTC", "0.5", "0.01"), konto("ETH", "2", "0"), konto("BTC", "0.25", "0")],
      has_next: true,
      cursor: "neste-side",
      size: 3,
    });
    expect(lesKontoside(side, "BTC")).toEqual({ beholdning: 0.76, neste: "neste-side" });
  });

  test("gir ingen neste side når has_next er false", () => {
    const side = JSON.stringify({ accounts: [konto("NOK", "100", "0")], has_next: false, cursor: "", size: 1 });
    expect(lesKontoside(side, "BTC")).toEqual({ beholdning: 0, neste: null });
  });

  test("kaster når svaret ikke har kontoer", () => {
    expect(() => lesKontoside(JSON.stringify({ error: "unauthorized" }), "BTC")).toThrow();
    const ugyldig = JSON.stringify({ accounts: [konto("BTC", "mye", "0")], has_next: false });
    expect(() => lesKontoside(ugyldig, "BTC")).toThrow();
  });
});

describe("coinbaseBeholdning", () => {
  const oppsett = { nokkelnavn, hemmelighet };
  const side = (accounts: unknown[], cursor: string | null) =>
    new Response(JSON.stringify({ accounts, has_next: cursor !== null, cursor: cursor ?? "" }));

  test("henter alle sidene med et nytt Bearer-token per kall og summerer BTC", async () => {
    const kall: { url: string; auth: string | null }[] = [];
    const svar = [side([konto("BTC", "0.1", "0")], "side-2"), side([konto("BTC", "0.2", "0.05")], null)];
    const kilde = coinbaseBeholdning(oppsett, async (url, init) => {
      kall.push({ url, auth: new Headers(init?.headers).get("authorization") });
      return svar.shift()!;
    });
    expect(await kilde.hent()).toBe(0.35);
    expect(kall.map((k) => k.url)).toEqual([
      "https://api.coinbase.com/api/v3/brokerage/accounts?limit=250",
      "https://api.coinbase.com/api/v3/brokerage/accounts?limit=250&cursor=side-2",
    ]);
    expect(kall.every((k) => k.auth?.startsWith("Bearer ey"))).toBe(true);
    expect(kall[0].auth).not.toBe(kall[1].auth);
  });

  test("feiler kontrollert uten å hente når nøkkelen ikke er satt opp", async () => {
    const kilde = coinbaseBeholdning({}, async () => {
      throw new Error("skulle ikke hente");
    });
    await expect(kilde.hent()).rejects.toThrow(/ikke satt opp/);
    expect(kilde.lenke).toBe("https://www.coinbase.com/home");
  });

  test("kaster med statuskoden når Coinbase avviser nøkkelen", async () => {
    const kilde = coinbaseBeholdning(oppsett, async () => new Response("", { status: 401 }));
    await expect(kilde.hent()).rejects.toThrow(/401/);
  });
});
