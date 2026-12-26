import { describe, expect, test } from "bun:test";
import { beregnMaaned, type KontoForUtregning } from "./utregning";
import type { Kategori } from "./konto";
import { kontoFor } from "./testdata";

const konto = (id: number, kategori: Kategori, avsluttet: string | null = null) => kontoFor(id, kategori, { avsluttet });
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
    konto: KontoForUtregning;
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
      konto: kontoFor(1, "bankinnskudd", { fraMaaned: "2025-06" }),
      saldoer: [],
      mangler: false,
      vises: false,
    },
    {
      navn: "konto som startet denne måneden mangler",
      konto: kontoFor(1, "bankinnskudd", { fraMaaned: "2025-03" }),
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

describe("beregnMaaned: belåningsgrad", () => {
  const kontoer = [
    konto(1, "bolig"),
    { ...konto(2, "gjeld"), pantIBolig: true },
    { ...konto(3, "gjeld"), pantIBolig: true },
    konto(4, "gjeld"),
    konto(5, "bankinnskudd"),
  ];

  test.each([
    {
      navn: "boliglån og fellesgjeld delt på boligens markedsverdi",
      saldoer: [saldo(1, 4_000_000), saldo(2, 2_000_000), saldo(3, 1_000_000)],
      forventet: 0.75,
    },
    {
      navn: "gjeld uten pant i boligen teller ikke",
      saldoer: [saldo(1, 4_000_000), saldo(2, 2_000_000), saldo(4, 500_000), saldo(5, 100_000)],
      forventet: 0.5,
    },
    { navn: "ingen gjeld med pant gir 0", saldoer: [saldo(1, 4_000_000), saldo(4, 500_000)], forventet: 0 },
    { navn: "uten boligsaldo finnes ingen belåningsgrad", saldoer: [saldo(2, 2_000_000)], forventet: null },
  ])("$navn", ({ saldoer, forventet }) => {
    expect(beregnMaaned({ maaned: "2025-03", kontoer, saldoer }).belaaningsgrad).toBe(forventet);
  });
});

describe("beregnMaaned: skattemessig formue", () => {
  const kontoer = [
    { ...konto(1, "finansielle_investeringer"), eiendelstype: "aksjefond" },
    { ...konto(2, "finansielle_investeringer"), eiendelstype: "krypto" },
    konto(3, "bankinnskudd"),
    konto(4, "bolig"),
    konto(5, "gjeld"),
  ];
  const saldoer = [saldo(1, 100_000), saldo(2, 10_000), saldo(3, 50_000), saldo(4, 4_000_000), saldo(5, 2_000_000)];
  const verdsettelsesrabatter = [
    { aar: 2023, eiendelstype: "aksjefond", sats: 0.2 },
    { aar: 2024, eiendelstype: "aksjefond", sats: 0.25 },
    { aar: 2025, eiendelstype: "aksjefond", sats: 0.2 },
  ];
  const formuesverdier = [
    { kontoId: 4, aar: 2023, verdi: 900_000 },
    { kontoId: 4, aar: 2024, verdi: 1_000_000 },
  ];

  test.each([
    {
      navn: "rabatten for året trekkes fra, og bolig regnes med formuesverdien",
      maaned: "2023-06",
      // 80 000 + 10 000 + 50 000 + 900 000 − 2 000 000
      forventet: -960_000,
    },
    {
      navn: "en annen sats et annet år",
      maaned: "2024-06",
      // 75 000 + 10 000 + 50 000 + 1 000 000 − 2 000 000
      forventet: -865_000,
    },
    {
      navn: "uten formuesverdi for året brukes siste kjente formuesverdi",
      maaned: "2025-01",
      // 80 000 + 10 000 + 50 000 + 1 000 000 − 2 000 000
      forventet: -860_000,
    },
    {
      navn: "uten sats for året brukes siste kjente sats",
      maaned: "2026-01",
      forventet: -860_000,
    },
  ])("$navn", ({ maaned, forventet }) => {
    const resultat = beregnMaaned({ maaned, kontoer, saldoer, skattegrunnlag: { verdsettelsesrabatter, formuesverdier } });
    expect(resultat.skattemessigFormue).toBe(forventet);
  });

  test("krypto og typer uten sats regnes med full verdi", () => {
    const resultat = beregnMaaned({
      maaned: "2024-06",
      kontoer: kontoer.slice(0, 3),
      saldoer: saldoer.slice(0, 3),
      skattegrunnlag: { verdsettelsesrabatter: [...verdsettelsesrabatter, { aar: 2024, eiendelstype: "krypto", sats: 0 }], formuesverdier },
    });
    expect(resultat.skattemessigFormue).toBe(135_000);
  });

  test("en kryptokonto regnes med full verdi selv om eiendelstypen har en sats", () => {
    const resultat = beregnMaaned({
      maaned: "2024-06",
      kontoer: [{ ...konto(2, "finansielle_investeringer"), eiendelstype: "aksjefond", kontotype: "krypto" as const }],
      saldoer: [saldo(2, 10_000)],
      skattegrunnlag: { verdsettelsesrabatter, formuesverdier },
    });
    expect(resultat.skattemessigFormue).toBe(10_000);
  });

  test("sats fra et senere år brukes ikke", () => {
    const resultat = beregnMaaned({
      maaned: "2022-06",
      kontoer: kontoer.slice(0, 1),
      saldoer: saldoer.slice(0, 1),
      skattegrunnlag: { verdsettelsesrabatter, formuesverdier },
    });
    expect(resultat.skattemessigFormue).toBe(100_000);
  });

  test("uten skattegrunnlag regnes alt med full verdi", () => {
    const resultat = beregnMaaned({ maaned: "2024-06", kontoer: kontoer.slice(0, 3), saldoer: saldoer.slice(0, 3) });
    expect(resultat.skattemessigFormue).toBe(160_000);
  });

  test("bolig med saldo, men uten formuesverdi, gir ingen skattemessig formue", () => {
    const resultat = beregnMaaned({
      maaned: "2022-06",
      kontoer,
      saldoer,
      skattegrunnlag: { verdsettelsesrabatter, formuesverdier },
    });
    expect(resultat.skattemessigFormue).toBeNull();
  });
});
