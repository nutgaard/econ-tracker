import { describe, expect, test } from "bun:test";
import { beregnMaaned } from "./utregning";
import type { Kategori } from "./konto";

const konto = (id: number, kategori: Kategori, avsluttet: string | null = null) => ({ id, kategori, avsluttet });
const saldo = (kontoId: number, belop: number) => ({ kontoId, belop, kilde: "manuell" as const });

describe("beregnMaaned: nettoformue", () => {
  test.each([
    { navn: "bare eiendeler", saldoer: [saldo(1, 100_000), saldo(2, 50_000)], nettoformue: 150_000 },
    { navn: "gjeld trekkes fra", saldoer: [saldo(1, 100_000), saldo(3, 30_000)], nettoformue: 70_000 },
    { navn: "mer gjeld enn eiendeler", saldoer: [saldo(1, 10_000), saldo(3, 30_000)], nettoformue: -20_000 },
    { navn: "ingen saldoer", saldoer: [], nettoformue: 0 },
  ])("$navn", ({ saldoer, nettoformue }) => {
    const kontoer = [konto(1, "bankinnskudd"), konto(2, "finansielle_investeringer"), konto(3, "gjeld")];
    expect(beregnMaaned({ maaned: "2025-03", kontoer, saldoer }).nettoformue).toBe(nettoformue);
  });
});

describe("beregnMaaned: summer per kategori", () => {
  const kontoer = [
    konto(1, "bankinnskudd"),
    konto(2, "bankinnskudd"),
    konto(3, "finansielle_investeringer"),
    konto(4, "bolig"),
    konto(5, "losore"),
    konto(6, "gjeld"),
    konto(7, "gjeld"),
  ];

  test("summerer saldoene innen hver kategori, og eiendeler og gjeld hver for seg", () => {
    const saldoer = [
      saldo(1, 20_000),
      saldo(2, 80_000),
      saldo(3, 200_000),
      saldo(4, 3_000_000),
      saldo(5, 25_000),
      saldo(6, 2_000_000),
      saldo(7, 500_000),
    ];
    const resultat = beregnMaaned({ maaned: "2025-03", kontoer, saldoer });
    expect(resultat.sumPerKategori).toEqual({
      bankinnskudd: 100_000,
      finansielle_investeringer: 200_000,
      bolig: 3_000_000,
      losore: 25_000,
      gjeld: 2_500_000,
    });
    expect(resultat.sumEiendeler).toBe(3_325_000);
    expect(resultat.sumGjeld).toBe(2_500_000);
    expect(resultat.nettoformue).toBe(825_000);
  });

  test("kategorier uten saldo får 0", () => {
    const resultat = beregnMaaned({ maaned: "2025-03", kontoer, saldoer: [saldo(1, 1_000)] });
    expect(resultat.sumPerKategori).toEqual({
      bankinnskudd: 1_000,
      finansielle_investeringer: 0,
      bolig: 0,
      losore: 0,
      gjeld: 0,
    });
  });
});

describe("beregnMaaned: andel av formue", () => {
  const kontoer = [konto(1, "bankinnskudd"), konto(2, "bolig"), konto(3, "gjeld")];
  const andeler = (saldoer: readonly ReturnType<typeof saldo>[]) =>
    Object.fromEntries(
      beregnMaaned({ maaned: "2025-03", kontoer, saldoer }).kontoer.map((k) => [k.kontoId, k.andelAvFormue]),
    );

  test.each([
    {
      navn: "andel er saldo delt på sum eiendeler, og gjeld har ingen andel",
      saldoer: [saldo(1, 250_000), saldo(2, 750_000), saldo(3, 600_000)],
      forventet: { 1: 0.25, 2: 0.75, 3: null },
    },
    {
      navn: "én eiendel har hele formuen",
      saldoer: [saldo(1, 40_000)],
      forventet: { 1: 1, 2: null, 3: null },
    },
    {
      navn: "ingen andel når sum eiendeler er 0",
      saldoer: [saldo(1, 0), saldo(3, 10_000)],
      forventet: { 1: null, 2: null, 3: null },
    },
  ])("$navn", ({ saldoer, forventet }) => {
    expect(andeler(saldoer)).toEqual(forventet);
  });
});

describe("beregnMaaned: kontoer som mangler", () => {
  type Tilfelle = {
    navn: string;
    konto: { id: number; kategori: Kategori; avsluttet: string | null; fraMaaned?: string | null };
    saldoer: ReturnType<typeof saldo>[];
    mangler: boolean;
    vises: boolean;
  };

  test.each<Tilfelle>([
    { navn: "åpen konto uten saldo mangler", konto: konto(1, "bankinnskudd"), saldoer: [], mangler: true, vises: true },
    {
      navn: "åpen konto med saldo mangler ikke",
      konto: konto(1, "bankinnskudd"),
      saldoer: [saldo(1, 5_000)],
      mangler: false,
      vises: true,
    },
    {
      navn: "konto avsluttet i en senere måned mangler",
      konto: konto(1, "bankinnskudd", "2025-04-10"),
      saldoer: [],
      mangler: true,
      vises: true,
    },
    {
      navn: "konto avsluttet i samme måned mangler ikke og vises ikke",
      konto: konto(1, "bankinnskudd", "2025-03-31"),
      saldoer: [],
      mangler: false,
      vises: false,
    },
    {
      navn: "konto avsluttet tidligere mangler ikke og vises ikke",
      konto: konto(1, "gjeld", "2024-12-01"),
      saldoer: [],
      mangler: false,
      vises: false,
    },
    {
      navn: "avsluttet konto beholder saldoen den har",
      konto: konto(1, "bankinnskudd", "2024-12-01"),
      saldoer: [saldo(1, 7_000)],
      mangler: false,
      vises: true,
    },
    {
      navn: "konto som starter i en senere måned mangler ikke og vises ikke",
      konto: { ...konto(1, "bankinnskudd"), fraMaaned: "2025-06" },
      saldoer: [],
      mangler: false,
      vises: false,
    },
    {
      navn: "konto som startet denne måneden mangler",
      konto: { ...konto(1, "bankinnskudd"), fraMaaned: "2025-03" },
      saldoer: [],
      mangler: true,
      vises: true,
    },
  ])("$navn", ({ konto: k, saldoer, mangler, vises }) => {
    const resultat = beregnMaaned({ maaned: "2025-03", kontoer: [k], saldoer });
    expect(resultat.mangler).toEqual(mangler ? [k.id] : []);
    expect(resultat.kontoer.map((r) => r.kontoId)).toEqual(vises ? [k.id] : []);
  });

  test("en manglende konto teller ikke med i summene", () => {
    const kontoer = [konto(1, "bankinnskudd"), konto(2, "bankinnskudd"), konto(3, "gjeld")];
    const resultat = beregnMaaned({ maaned: "2025-03", kontoer, saldoer: [saldo(1, 60_000)] });
    expect(resultat.mangler).toEqual([2, 3]);
    expect(resultat.sumEiendeler).toBe(60_000);
    expect(resultat.nettoformue).toBe(60_000);
  });
});
