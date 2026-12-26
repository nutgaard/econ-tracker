import { describe, expect, test } from "bun:test";
import { tolkAarsark } from "./aarsark";
import type { Rutenett } from "./rutenett";

/** Et lite årsark med samme oppsett som regnearket, med oppdiktede tall. */
const aarsark = (overskrifter: readonly (string | number | null)[]): Rutenett => [
  [" ", ...overskrifter],
  ["Meta:"],
  ["Bitcoinpris", 100, 110, 120],
  ["Likvide midler:"],
  ["Brukskonto", 1000, 1100, 1200],
  ["Krypto", 50, 55, 60],
  ["Coinbase", 0.5, 0.5, 0.5],
  ["Totalt", 1050, 1155, 1260],
  [],
  ["Eiendeler:"],
  ["Hytte", 9000, 9100, 9200],
  ["Ligningsverdi", 2000, 2000, 2000],
  ["Sum", 10050, 10255, 10460],
  ["Gjeld:"],
  ["Lån", -4000, -3900, -3800],
  ["Sum lån", -4000, -3900, -3800],
  ["Belåningsgrad", 0.44, 0.43, 0.41],
  ["Ligningsverdi:", -950, -745, -540],
  ["Resultat:", 6050, 6355, 6660],
];

describe("tolkAarsark: kolonner", () => {
  test("kopien av forrige år hoppes over, og månedene får året fra arket", () => {
    const ark = tolkAarsark("2030", aarsark([2029, "Januar 2030", "Februar"]));
    expect(ark.kolonner.map((k) => k.periode)).toEqual([
      { type: "maaned", maaned: "2030-01" },
      { type: "maaned", maaned: "2030-02" },
    ]);
  });

  test("årsoppsummeringen blir nåstatus datert siste dag i året", () => {
    const ark = tolkAarsark("2030", aarsark([2029, "Desember", "End-of-Year"]));
    expect(ark.kolonner.map((k) => k.periode)).toEqual([
      { type: "maaned", maaned: "2030-12" },
      { type: "nastatus", dato: "2030-12-31" },
    ]);
    const naa = tolkAarsark("2030", aarsark([2029, "Desember", "Nåværende"]));
    expect(naa.kolonner[1].periode).toEqual({ type: "nastatus", dato: "2030-12-31" });
  });

  test("det første arket uten kopi starter med en måned", () => {
    const ark = tolkAarsark("2030", aarsark(["Juli 2030", "August", "September"]));
    expect(ark.kolonner.map((k) => k.periode)).toEqual([
      { type: "maaned", maaned: "2030-07" },
      { type: "maaned", maaned: "2030-08" },
      { type: "maaned", maaned: "2030-09" },
    ]);
  });

  test("måneder kan mangle, og lesingen stopper ved første tomme overskrift", () => {
    const rutenett = aarsark([2029, "Mai", "August"]);
    rutenett[0].push(null, "Dollar");
    const ark = tolkAarsark("2030", rutenett);
    expect(ark.kolonner.map((k) => k.periode)).toEqual([
      { type: "maaned", maaned: "2030-05" },
      { type: "maaned", maaned: "2030-08" },
    ]);
  });

  test.each([
    { navn: "ukjent overskrift", overskrifter: [2029, "Primo"] },
    { navn: "feil år i overskriften", overskrifter: ["Januar 2031"] },
    { navn: "samme måned to ganger", overskrifter: ["Mars", "Mars"] },
  ])("$navn gir feil", ({ overskrifter }) => {
    expect(() => tolkAarsark("2030", aarsark(overskrifter))).toThrow();
  });

  test("arknavnet må være et år", () => {
    expect(() => tolkAarsark("Oversikt", aarsark(["Januar"]))).toThrow();
  });
});

describe("tolkAarsark: rader", () => {
  const ark = tolkAarsark("2030", aarsark([2029, "Januar 2030", "Nåværende"]));

  test("kontoradene gir saldoene per kolonne slik de står, uten meta- og sumrader", () => {
    expect(ark.kolonner[0].saldoer).toEqual([
      { etikett: "Brukskonto", verdi: 1100 },
      { etikett: "Krypto", verdi: 55 },
      { etikett: "Hytte", verdi: 9100 },
      { etikett: "Lån", verdi: -3900 },
    ]);
  });

  test("ligningsverdien på boligen leses for hver kolonne", () => {
    expect(ark.kolonner.map((k) => k.formuesverdi)).toEqual([2000, 2000]);
  });

  test("arkets summer leses som kontrolltall", () => {
    expect(ark.kolonner[1].kontrolltall).toEqual({
      likvideMidler: 1260,
      sumEiendeler: 10460,
      sumGjeld: -3800,
      belaaningsgrad: 0.41,
      skattemessigFormue: -540,
      nettoformue: 6660,
    });
  });

  test("en tom celle gir ingen saldo, og tekst i et kontrolltall gir null", () => {
    const rutenett = aarsark([2029, "Januar"]);
    rutenett[4][2] = null;
    rutenett[16][2] = "N/A";
    const k = tolkAarsark("2030", rutenett).kolonner[0];
    expect(k.saldoer.map((s) => s.etikett)).not.toContain("Brukskonto");
    expect(k.kontrolltall.belaaningsgrad).toBeNull();
  });

  test("tekst i en kontorad gir feil", () => {
    const rutenett = aarsark([2029, "Januar"]);
    rutenett[4][2] = "#REF!";
    expect(() => tolkAarsark("2030", rutenett)).toThrow();
  });

  test("en etikett som står to ganger, får løpenummer", () => {
    const rutenett = aarsark([2029, "Januar"]);
    rutenett.splice(11, 0, ["Diverse", 0, 0, 0], ["Diverse", 0, 0, 0]);
    const etiketter = tolkAarsark("2030", rutenett).kolonner[0].saldoer.map((s) => s.etikett);
    expect(etiketter).toContain("Diverse");
    expect(etiketter).toContain("Diverse (2)");
  });

  test("verdsettelsesrabattene leses fra blokken ved siden av", () => {
    const rutenett = aarsark([2029, "Januar"]);
    rutenett[10][6] = "Verdisettingsrabatt";
    rutenett[11][6] = "Bolig - Primær";
    rutenett[11][7] = 0.75;
    rutenett[12][6] = "Aksjefond";
    rutenett[12][7] = 0.2;
    expect(tolkAarsark("2030", rutenett).rabatter).toEqual([
      { etikett: "Bolig - Primær", sats: 0.75 },
      { etikett: "Aksjefond", sats: 0.2 },
    ]);
  });
});
