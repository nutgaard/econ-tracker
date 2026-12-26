import { describe, expect, test } from "bun:test";
import type { Kontrolltall } from "./aarsark";
import type { Importplan } from "./importplan";
import { kontroller } from "./kontroll";

/**
 * Én måned med oppdiktede tall: bank 1000, fond 2000 (rabatt 20 %), krypto 500,
 * bolig 9000 (formuesverdi 3000), løsøre 300 (rabatt 100 %), boliglån 4000 og studielån 1000.
 */
const arketsTall: Kontrolltall = {
  likvideMidler: 3500,
  sumEiendeler: 12_800,
  sumGjeld: -5000,
  belaaningsgrad: 4000 / 9000,
  // Arket gir krypto samme rabatt som fond: 1000 + 1600 + 400 + 3000 − 5000.
  skattemessigFormue: 1000,
  nettoformue: 7800,
};

const lagPlan = (tall: Kontrolltall = arketsTall): Importplan => ({
  kontoer: [
    { navn: "Bank", kategori: "bankinnskudd", kontotype: "manuell" },
    { navn: "Fond", kategori: "finansielle_investeringer", eiendelstype: "aksjefond", kontotype: "manuell" },
    { navn: "Krypto", kategori: "finansielle_investeringer", eiendelstype: "krypto", kontotype: "krypto", kryptokilde: "coinbase" },
    { navn: "Hytte", kategori: "bolig", kontotype: "manuell" },
    { navn: "Ting", kategori: "losore", eiendelstype: "losore", kontotype: "manuell" },
    { navn: "Boliglån", kategori: "gjeld", pantIBolig: true, kontotype: "manuell" },
    { navn: "Studielån", kategori: "gjeld", kontotype: "manuell" },
  ],
  manedsavslutninger: [
    {
      maaned: "2030-01",
      saldoer: [
        { konto: "Bank", belop: 1000 },
        { konto: "Fond", belop: 2000 },
        { konto: "Krypto", belop: 500 },
        { konto: "Hytte", belop: 9000 },
        { konto: "Ting", belop: 300 },
        { konto: "Boliglån", belop: 4000 },
        { konto: "Studielån", belop: 1000 },
      ],
    },
  ],
  nastatuser: [],
  formuesverdier: [{ konto: "Hytte", aar: 2030, verdi: 3000 }],
  verdsettelsesrabatter: [
    { aar: 2030, eiendelstype: "aksjefond", sats: 0.2 },
    { aar: 2030, eiendelstype: "losore", sats: 1 },
  ],
  verdipapirer: [],
  fondstransaksjoner: [],
  kontrolltall: [{ periode: { type: "maaned", maaned: "2030-01" }, tall }],
});

const avvik = (plan: Importplan) => kontroller(plan, "aksjefond").filter((s) => !s.ok);

describe("kontroller", () => {
  test("summene regnet ut med utregningsmodulen treffer arket, og skattemessig formue avviker med krypto × rabatt", () => {
    const sjekker = kontroller(lagPlan(), "aksjefond");
    expect(sjekker).toHaveLength(6);
    expect(sjekker.filter((s) => !s.ok)).toEqual([]);
    expect(sjekker.find((s) => s.tall === "skattemessigFormue")?.forventetAvvik).toBe(100);
  });

  test("et avvik i en sum meldes", () => {
    const feil = avvik(lagPlan({ ...arketsTall, sumEiendeler: 12_801 }));
    expect(feil.map((s) => s.tall)).toEqual(["sumEiendeler"]);
  });

  test("skattemessig formue som treffer arket nøyaktig, er et avvik (krypto skal ikke ha rabatt)", () => {
    const feil = avvik(lagPlan({ ...arketsTall, skattemessigFormue: 1100 }));
    expect(feil.map((s) => s.tall)).toEqual(["skattemessigFormue"]);
  });

  test("avrunding til øre godtas", () => {
    expect(avvik(lagPlan({ ...arketsTall, likvideMidler: 3500.004 }))).toEqual([]);
  });

  test("et kontrolltall som mangler i arket, sjekkes ikke", () => {
    expect(kontroller(lagPlan({ ...arketsTall, belaaningsgrad: null }), "aksjefond")).toHaveLength(5);
  });

  test("nåstatus kontrolleres med satsene for året", () => {
    const plan = lagPlan();
    const nastatus: Importplan = {
      ...plan,
      manedsavslutninger: [],
      nastatuser: [{ dato: "2030-12-31", saldoer: plan.manedsavslutninger[0].saldoer }],
      kontrolltall: [{ periode: { type: "nastatus", dato: "2030-12-31" }, tall: arketsTall }],
    };
    expect(avvik(nastatus)).toEqual([]);
  });
});
