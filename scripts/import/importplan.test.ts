import { describe, expect, test } from "bun:test";
import type { Aarsark, Kolonne, Periode } from "./aarsark";
import type { Fondskjopsark } from "./fondskjop";
import { lagImportplan, type Importplan, type Importresultat } from "./importplan";
import type { Oppsett } from "./oppsett";

const kontrolltall = {
  likvideMidler: null,
  sumEiendeler: null,
  sumGjeld: null,
  belaaningsgrad: null,
  skattemessigFormue: null,
  nettoformue: null,
};

const maaned = (m: string): Periode => ({ type: "maaned", maaned: m });

const kolonne = (periode: Periode, saldoer: Record<string, number>, formuesverdi: number | null = null): Kolonne => ({
  periode,
  saldoer: Object.entries(saldoer).map(([etikett, verdi]) => ({ etikett, verdi })),
  formuesverdi,
  kontrolltall,
});

const ark = (aar: number, kolonner: Kolonne[], rabatter = [{ etikett: "Aksjefond", sats: 0.2 }]): Aarsark => ({
  aar,
  kolonner,
  rabatter,
});

const oppsett: Oppsett = {
  kontoer: {
    Brukskonto: { kategori: "bankinnskudd" },
    Fondskonto: { navn: "Mine fond", kategori: "finansielle_investeringer", eiendelstype: "aksjefond" },
    Krypto: { kategori: "finansielle_investeringer", eiendelstype: "krypto" },
    Hytte: { kategori: "bolig" },
    Lån: { kategori: "gjeld", pantIBolig: true },
    Diverse: null,
  },
  rabatter: { Aksjefond: "aksjefond", "Bolig - Primær": null },
  ekstraRabatter: {},
  fondskonto: "Fondskonto",
  fondskontoer: {},
  kryptorabatt: "aksjefond",
  rettelser: [],
};

const ingenFond: Fondskjopsark = { transaksjoner: [], verdipapirer: [] };

function plan(resultat: Importresultat): Importplan {
  if (resultat.type === "feil") throw new Error(resultat.feil.join("\n"));
  return resultat.plan;
}

const feil = (resultat: Importresultat) => (resultat.type === "feil" ? resultat.feil : []);

describe("lagImportplan: saldoer", () => {
  test("hver månedskolonne blir en månedsavslutning med saldoene slik de står, og gjeld blir positiv", () => {
    const p = plan(
      lagImportplan(
        [ark(2030, [kolonne(maaned("2030-01"), { Brukskonto: 1000.004, Fondskonto: 500, Lån: -4000 })])],
        ingenFond,
        oppsett,
      ),
    );
    expect(p.manedsavslutninger).toEqual([
      {
        maaned: "2030-01",
        saldoer: [
          { konto: "Brukskonto", belop: 1000 },
          { konto: "Mine fond", belop: 500 },
          { konto: "Lån", belop: 4000 },
        ],
      },
    ]);
  });

  test("årsoppsummeringen blir nåstatus", () => {
    const p = plan(
      lagImportplan(
        [ark(2030, [kolonne({ type: "nastatus", dato: "2030-12-31" }, { Brukskonto: 1200 })])],
        ingenFond,
        oppsett,
      ),
    );
    expect(p.manedsavslutninger).toEqual([]);
    expect(p.nastatuser).toEqual([{ dato: "2030-12-31", saldoer: [{ konto: "Brukskonto", belop: 1200 }] }]);
  });

  test("kontoene som brukes, kommer med oppsettet sitt, og navnet fra oppsettet går foran etiketten", () => {
    const p = plan(
      lagImportplan([ark(2030, [kolonne(maaned("2030-01"), { Brukskonto: 1, Fondskonto: 2, Diverse: 0 })])], ingenFond, oppsett),
    );
    expect(p.kontoer).toEqual([
      { navn: "Brukskonto", kategori: "bankinnskudd", kontotype: "manuell" },
      { navn: "Mine fond", kategori: "finansielle_investeringer", eiendelstype: "aksjefond", kontotype: "fond" },
    ]);
  });

  test("en rad som ikke står i oppsettet, gir feil", () => {
    const resultat = lagImportplan([ark(2030, [kolonne(maaned("2030-01"), { Sparegris: 10 })])], ingenFond, oppsett);
    expect(feil(resultat).join()).toContain("Sparegris");
  });

  test("en rad som hoppes over, må være tom eller 0", () => {
    const resultat = lagImportplan([ark(2030, [kolonne(maaned("2030-01"), { Diverse: 10 })])], ingenFond, oppsett);
    expect(feil(resultat).join()).toContain("Diverse");
  });
});

describe("lagImportplan: skattegrunnlag", () => {
  test("ligningsverdien blir formuesverdien på boligen for året", () => {
    const p = plan(
      lagImportplan(
        [
          ark(2030, [kolonne(maaned("2030-01"), { Hytte: 9000 }, 2000), kolonne(maaned("2030-02"), { Hytte: 9100 }, 2000)]),
          ark(2031, [kolonne(maaned("2031-01"), { Hytte: 9200 }, 2100)]),
        ],
        ingenFond,
        oppsett,
      ),
    );
    expect(p.formuesverdier).toEqual([
      { konto: "Hytte", aar: 2030, verdi: 2000 },
      { konto: "Hytte", aar: 2031, verdi: 2100 },
    ]);
  });

  test("ulik ligningsverdi i samme år gir feil", () => {
    const resultat = lagImportplan(
      [ark(2030, [kolonne(maaned("2030-01"), { Hytte: 9000 }, 2000), kolonne(maaned("2030-02"), { Hytte: 9000 }, 2500)])],
      ingenFond,
      oppsett,
    );
    expect(feil(resultat).join()).toContain("2030");
  });

  test("rabattene fra arket og de ekstra rabattene gjelder for hvert år", () => {
    const p = plan(
      lagImportplan(
        [ark(2030, [kolonne(maaned("2030-01"), { Brukskonto: 1 })], [
          { etikett: "Bolig - Primær", sats: 0.75 },
          { etikett: "Aksjefond", sats: 0.25 },
        ])],
        ingenFond,
        { ...oppsett, ekstraRabatter: { losore: 1 } },
      ),
    );
    expect(p.verdsettelsesrabatter).toEqual([
      { aar: 2030, eiendelstype: "aksjefond", sats: 0.25 },
      { aar: 2030, eiendelstype: "losore", sats: 1 },
    ]);
  });

  test("en rabatt som ikke står i oppsettet, gir feil", () => {
    const resultat = lagImportplan(
      [ark(2030, [kolonne(maaned("2030-01"), { Brukskonto: 1 })], [{ etikett: "Obligasjoner", sats: 0.1 }])],
      ingenFond,
      oppsett,
    );
    expect(feil(resultat).join()).toContain("Obligasjoner");
  });
});

describe("lagImportplan: fondstransaksjoner", () => {
  const fond: Fondskjopsark = {
    transaksjoner: [
      { rad: 2, dato: "2030-02-03", fond: "Alfa Indeks", antall: 10.1234567, andelskurs: 100 },
      { rad: 3, dato: "2030-03-03", fond: "Alfa Indeks", antall: -2, andelskurs: 110 },
    ],
    verdipapirer: [
      { navn: "Alfa Indeks", identifikator: "NO0000000001.ALFA-WOMF" },
      { navn: "Beta Global", identifikator: "NO0000000002.BETA-WOMF" },
    ],
  };

  test("alle transaksjonene føres på fondskontoen med verdipapirets identifikator", () => {
    const p = plan(lagImportplan([], fond, oppsett));
    expect(p.verdipapirer).toEqual(fond.verdipapirer);
    expect(p.fondstransaksjoner.map(({ konto, identifikator, dato, antall, andelskurs }) => ({ konto, identifikator, dato, antall, andelskurs }))).toEqual([
      { konto: "Mine fond", identifikator: "NO0000000001.ALFA-WOMF", dato: "2030-02-03", antall: 10.123457, andelskurs: 100 },
      { konto: "Mine fond", identifikator: "NO0000000001.ALFA-WOMF", dato: "2030-03-03", antall: -2, andelskurs: 110 },
    ]);
    expect(p.kontoer).toContainEqual({
      navn: "Mine fond",
      kategori: "finansielle_investeringer",
      eiendelstype: "aksjefond",
      kontotype: "fond",
    });
  });

  test("en transaksjon med konto føres på kontoen fondskontoer peker på, og den blir en fondskonto", () => {
    const medKonto = { ...fond, transaksjoner: [{ ...fond.transaksjoner[0], konto: "BRUK" }, fond.transaksjoner[1]] };
    const p = plan(lagImportplan([], medKonto, { ...oppsett, fondskontoer: { BRUK: "Brukskonto" } }));
    expect(p.fondstransaksjoner.map((t) => t.konto)).toEqual(["Brukskonto", "Mine fond"]);
    expect(p.kontoer).toContainEqual({ navn: "Brukskonto", kategori: "bankinnskudd", kontotype: "fond" });
  });

  test("en konto som fondskontoer ikke kjenner gir feil", () => {
    const medKonto = { ...fond, transaksjoner: [{ ...fond.transaksjoner[0], konto: "UKJENT" }] };
    expect(feil(lagImportplan([], medKonto, oppsett)).join()).toContain("UKJENT");
  });

  test("to like kjøp samme dag får hver sin importnøkkel, så begge importeres", () => {
    const like = { ...fond, transaksjoner: [fond.transaksjoner[0], { ...fond.transaksjoner[0], rad: 3 }] };
    const nokler = plan(lagImportplan([], like, oppsett)).fondstransaksjoner.map((t) => t.importnokkel);
    expect(new Set(nokler).size).toBe(2);
  });

  test("importnøkkelen er den samme når arket importeres på nytt, også om rader er satt inn foran", () => {
    const nokler = (f: Fondskjopsark) => plan(lagImportplan([], f, oppsett)).fondstransaksjoner.map((t) => t.importnokkel);
    const nyRadForan = { rad: 2, dato: "2030-01-05", fond: "Alfa Indeks", antall: 1, andelskurs: 90 };
    const flyttet = { ...fond, transaksjoner: [nyRadForan, ...fond.transaksjoner.map((t) => ({ ...t, rad: t.rad + 1 }))] };
    expect(nokler(flyttet).slice(1)).toEqual(nokler(fond));
  });

  test("et fond uten identifikator gir feil", () => {
    const resultat = lagImportplan([], { ...fond, verdipapirer: [] }, oppsett);
    expect(feil(resultat).join()).toContain("Alfa Indeks");
  });

  test("en rettelse bytter fond på en transaksjon", () => {
    const p = plan(
      lagImportplan([], fond, { ...oppsett, rettelser: [{ dato: "2030-03-03", fond: "Alfa Indeks", nyttFond: "Beta Global" }] }),
    );
    expect(p.fondstransaksjoner.map((t) => t.identifikator)).toEqual(["NO0000000001.ALFA-WOMF", "NO0000000002.BETA-WOMF"]);
  });

  test("en rettelse som ikke treffer noen transaksjon, gir feil", () => {
    const resultat = lagImportplan([], fond, {
      ...oppsett,
      rettelser: [{ dato: "2031-01-01", fond: "Alfa Indeks", nyttFond: "Beta Global" }],
    });
    expect(feil(resultat)).toHaveLength(1);
  });

  test("en andelskurs langt unna fondets øvrige kurser gir en advarsel", () => {
    const resultat = lagImportplan(
      [],
      {
        ...fond,
        transaksjoner: [...fond.transaksjoner, { rad: 4, dato: "2030-04-03", fond: "Alfa Indeks", antall: 1, andelskurs: 3000 }],
      },
      oppsett,
    );
    expect(resultat.type === "ok" && resultat.advarsler.join()).toContain("Rad 4");
  });
});
