import { describe, expect, test } from "bun:test";
import { fondskonto, fondssaldo, medFondssaldoer, type Fondstransaksjon, type Kurs } from "./fond";

const KONTO = 1;
const GLOBAL = 10;

const tx = (dato: string, antall: number, andelskurs: number, verdipapirId = GLOBAL, kontoId = KONTO): Fondstransaksjon => ({
  kontoId,
  verdipapirId,
  dato,
  antall,
  andelskurs,
});
const kurs = (dato: string, verdi: number, verdipapirId = GLOBAL, kilde: Kurs["kilde"] = "manuell"): Kurs => ({
  verdipapirId,
  dato,
  verdi,
  kilde,
});

describe("fondskonto: beholdning", () => {
  test("kjøp legger til fondsandeler og salg trekker fra", () => {
    const status = fondskonto({
      kontoId: KONTO,
      dato: "2025-06-30",
      transaksjoner: [tx("2025-01-10", 100, 100), tx("2025-02-10", 50, 120), tx("2025-03-10", -30, 130)],
      kurser: [],
    });
    expect(status.fond.map((f) => [f.verdipapirId, f.beholdning])).toEqual([[GLOBAL, 120]]);
  });
});

describe("fondskonto: flere kontoer og føring tilbake i tid", () => {
  const transaksjoner = [
    tx("2025-03-10", 10, 100),
    tx("2025-01-10", 40, 100, GLOBAL, 2),
    tx("2025-01-05", 20, 100),
    tx("2025-07-01", 99, 100),
  ];

  test("hver konto har egne transaksjoner, og senere transaksjoner telles ikke", () => {
    const status = (kontoId: number) =>
      fondskonto({ kontoId, dato: "2025-06-30", transaksjoner, kurser: [] }).fond.map((f) => f.beholdning);
    expect(status(KONTO)).toEqual([30]);
    expect(status(2)).toEqual([40]);
  });

  test("en transaksjon ført tilbake i tid inngår i beholdningen fra sin egen dato", () => {
    const beholdning = (dato: string) =>
      fondskonto({ kontoId: KONTO, dato, transaksjoner, kurser: [] }).fond.map((f) => f.beholdning);
    expect(beholdning("2025-01-31")).toEqual([20]);
    expect(beholdning("2025-03-31")).toEqual([30]);
  });
});

describe("fondskonto: avkastning per fond", () => {
  // Kjøp 100 à 100 og 50 à 120, selg 30 à 130: nettoinnskudd 10 000 + 6 000 − 3 900 = 12 100.
  // Beholdning 120 à 150 = 18 000. Avkastning 18 000 − 12 100 = 5 900.
  const transaksjoner = [tx("2025-01-10", 100, 100), tx("2025-02-10", 50, 120), tx("2025-03-10", -30, 130)];

  test("nettoinnskudd, nåverdi og avkastning i kroner og prosent", () => {
    const [fond] = fondskonto({ kontoId: KONTO, dato: "2025-06-30", transaksjoner, kurser: [kurs("2025-06-30", 150)] }).fond;
    expect(fond.nettoinnskudd).toBe(12_100);
    expect(fond.naaverdi).toBe(18_000);
    expect(fond.avkastning).toBe(5_900);
    expect(fond.avkastningsprosent).toBeCloseTo(5_900 / 12_100, 10);
  });

  test("negativ avkastning når kursen har falt", () => {
    const [fond] = fondskonto({ kontoId: KONTO, dato: "2025-06-30", transaksjoner, kurser: [kurs("2025-06-30", 90)] }).fond;
    expect(fond.naaverdi).toBe(10_800);
    expect(fond.avkastning).toBe(-1_300);
  });
});

describe("fondskonto: andelskurs", () => {
  const transaksjoner = [tx("2025-01-10", 10, 100)];
  const naaverdi = (dato: string, kurser: Kurs[]) =>
    fondskonto({ kontoId: KONTO, dato, transaksjoner, kurser }).fond[0].naaverdi;

  test("bruker siste andelskurs på eller før datoen", () => {
    const kurser = [kurs("2025-05-30", 110), kurs("2025-06-27", 120), kurs("2025-07-01", 999)];
    expect(naaverdi("2025-06-30", kurser)).toBe(1_200);
  });

  test("en manuell andelskurs går foran en hentet samme dag", () => {
    const kurser = [kurs("2025-06-30", 120, GLOBAL, "manuell"), kurs("2025-06-30", 130, GLOBAL, "hentet")];
    expect(naaverdi("2025-06-30", kurser)).toBe(1_200);
    expect(naaverdi("2025-06-30", [...kurser].reverse())).toBe(1_200);
  });

  test("andelskursen til et annet verdipapir brukes ikke", () => {
    expect(naaverdi("2025-06-30", [kurs("2025-06-30", 120, 99)])).toBeNull();
  });

  test("uten andelskurs mangler nåverdi og avkastning, men nettoinnskuddet er kjent", () => {
    const [fond] = fondskonto({ kontoId: KONTO, dato: "2025-06-30", transaksjoner, kurser: [] }).fond;
    expect(fond).toMatchObject({ beholdning: 10, nettoinnskudd: 1_000, naaverdi: null, avkastning: null, avkastningsprosent: null });
  });

  test("et fond som er solgt helt har nåverdi 0 og trenger ingen andelskurs", () => {
    const [fond] = fondskonto({
      kontoId: KONTO,
      dato: "2025-06-30",
      transaksjoner: [...transaksjoner, tx("2025-03-10", -10, 130)],
      kurser: [],
    }).fond;
    expect(fond).toMatchObject({ beholdning: 0, nettoinnskudd: -300, naaverdi: 0, avkastning: 300, avkastningsprosent: null });
  });
});

describe("fondskonto: totalt per konto", () => {
  const NORDISK = 20;
  // Globalt: 10 à 100 inn, kurs 150 → 1 500. Nordisk: 20 à 50 inn, kurs 40 → 800.
  const transaksjoner = [tx("2025-01-10", 10, 100), tx("2025-01-10", 20, 50, NORDISK)];

  test("summerer nettoinnskudd, nåverdi og avkastning over fondene", () => {
    const status = fondskonto({
      kontoId: KONTO,
      dato: "2025-06-30",
      transaksjoner,
      kurser: [kurs("2025-06-30", 150), kurs("2025-06-30", 40, NORDISK)],
    });
    expect(status.total).toEqual({ nettoinnskudd: 2_000, naaverdi: 2_300, avkastning: 300, avkastningsprosent: 0.15 });
    expect(status.manglerKurs).toEqual([]);
  });

  test("mangler ett fond andelskurs, er kontoens nåverdi ukjent og fondet meldes", () => {
    const status = fondskonto({ kontoId: KONTO, dato: "2025-06-30", transaksjoner, kurser: [kurs("2025-06-30", 150)] });
    expect(status.total).toEqual({ nettoinnskudd: 2_000, naaverdi: null, avkastning: null, avkastningsprosent: null });
    expect(status.manglerKurs).toEqual([NORDISK]);
  });

  test("en konto uten transaksjoner har saldo 0", () => {
    const status = fondskonto({ kontoId: KONTO, dato: "2025-06-30", transaksjoner: [], kurser: [] });
    expect(status.total).toEqual({ nettoinnskudd: 0, naaverdi: 0, avkastning: 0, avkastningsprosent: null });
  });

  test("nåverdien avrundes til hele øre", () => {
    const status = fondskonto({
      kontoId: KONTO,
      dato: "2025-06-30",
      transaksjoner: [tx("2025-01-10", 12.3456, 101.11)],
      kurser: [kurs("2025-06-30", 123.45)],
    });
    expect(status.total.naaverdi).toBe(1_524.06);
    expect(status.total.nettoinnskudd).toBe(1_248.26);
  });
});

describe("fondssaldo: saldo i månedsavslutningen", () => {
  const transaksjoner = [tx("2025-01-10", 10, 100), tx("2025-02-03", 10, 110)];
  const kurser = [kurs("2025-01-31", 105), kurs("2025-02-28", 120)];

  test("regnes ut som beholdning × andelskurs ved utgangen av måneden", () => {
    expect(fondssaldo({ maaned: "2025-01", kontoId: KONTO, transaksjoner, kurser })).toEqual({ type: "utregnet", belop: 1_050 });
    expect(fondssaldo({ maaned: "2025-02", kontoId: KONTO, transaksjoner, kurser })).toEqual({ type: "utregnet", belop: 2_400 });
  });

  test("mangler andelskurs, er saldoen et hull", () => {
    expect(fondssaldo({ maaned: "2025-01", kontoId: KONTO, transaksjoner, kurser: [] })).toEqual({
      type: "mangler kurs",
      verdipapirer: [GLOBAL],
    });
  });

  test("uten transaksjoner før månedsslutt regnes ingen saldo ut", () => {
    expect(fondssaldo({ maaned: "2024-12", kontoId: KONTO, transaksjoner, kurser })).toEqual({ type: "uten transaksjoner" });
  });
});

describe("medFondssaldoer", () => {
  const transaksjoner = [tx("2025-01-10", 10, 100), tx("2025-01-10", 5, 100, GLOBAL, 2)];
  const kurser = [kurs("2025-01-31", 120)];
  const manuell = (kontoId: number, belop: number) => ({ kontoId, belop, kilde: "manuell" as const });

  test("legger utregnet saldo med kilden «utregnet» til hver fondskonto i månedsavslutningen", () => {
    const avslutninger = [{ maaned: "2025-01", saldoer: [manuell(3, 500)] }];
    expect(medFondssaldoer(avslutninger, [KONTO, 2], transaksjoner, kurser)).toEqual([
      {
        maaned: "2025-01",
        saldoer: [manuell(3, 500), { kontoId: KONTO, belop: 1_200, kilde: "utregnet" }, { kontoId: 2, belop: 600, kilde: "utregnet" }],
      },
    ]);
  });

  test("en ført saldo (f.eks. importert historikk) går foran den utregnede", () => {
    const avslutninger = [{ maaned: "2025-01", saldoer: [manuell(KONTO, 999)] }];
    expect(medFondssaldoer(avslutninger, [KONTO], transaksjoner, kurser)[0].saldoer).toEqual([manuell(KONTO, 999)]);
  });

  test("uten andelskurs eller transaksjoner legges ingen saldo til", () => {
    const avslutninger = [
      { maaned: "2025-01", saldoer: [] },
      { maaned: "2024-12", saldoer: [] },
    ];
    expect(medFondssaldoer(avslutninger, [KONTO], transaksjoner, [])).toEqual(avslutninger);
    expect(medFondssaldoer(avslutninger, [KONTO], transaksjoner, kurser)[1].saldoer).toEqual([]);
  });

  test("kontoer som ikke er fondskontoer får ingen utregnet saldo", () => {
    const avslutninger = [{ maaned: "2025-01", saldoer: [] }];
    expect(medFondssaldoer(avslutninger, [], transaksjoner, kurser)[0].saldoer).toEqual([]);
  });
});
