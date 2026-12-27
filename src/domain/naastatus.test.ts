import { describe, expect, test } from "bun:test";
import { hentedeSaldoer, naastatus } from "./naastatus";

const kontoer = [
  { id: 1, kategori: "bankinnskudd" as const, avsluttet: null },
  { id: 2, kategori: "finansielle_investeringer" as const, avsluttet: null },
  { id: 3, kategori: "gjeld" as const, avsluttet: null },
];

// Siste virkedag i mars 2026 er tirsdag 31.
const avslutning = {
  maaned: "2026-03",
  saldoer: [
    { kontoId: 1, belop: 10000, kilde: "manuell" as const },
    { kontoId: 2, belop: 50000, kilde: "utregnet" as const },
    { kontoId: 3, belop: 20000, kilde: "manuell" as const },
  ],
};

describe("naastatus", () => {
  test("nyeste nåstatus per konto etter månedsavslutningen, ellers saldoen fra månedsavslutningen", () => {
    const saldoer = [
      { kontoId: 1, dato: "2026-04-05", belop: 11000, kilde: "manuell" as const },
      { kontoId: 1, dato: "2026-04-12", belop: 12500, kilde: "manuell" as const },
      { kontoId: 3, dato: "2026-04-05", belop: 19000, kilde: "manuell" as const },
    ];
    expect(naastatus({ kontoer, avslutning, saldoer, iDag: "2026-12-27" })).toEqual({
      dato: "2026-04-12",
      saldoer: [
        { kontoId: 1, belop: 12500, kilde: "manuell" },
        { kontoId: 2, belop: 50000, kilde: "utregnet" },
        { kontoId: 3, belop: 19000, kilde: "manuell" },
      ],
      nettoformue: 43500,
      endring: 3500,
    });
  });

  test("en nåstatus datert etter i dag brukes ikke, f.eks. en årsoppsummering fra importen", () => {
    const saldoer = [
      { kontoId: 1, dato: "2026-12-27", belop: 12000, kilde: "hentet" as const },
      { kontoId: 1, dato: "2026-12-31", belop: 99000, kilde: "manuell" as const },
    ];
    const naa = naastatus({ kontoer, avslutning, saldoer, iDag: "2026-12-27" });
    expect(naa?.dato).toBe("2026-12-27");
    expect(naa?.saldoer[0]).toEqual({ kontoId: 1, belop: 12000, kilde: "hentet" });
  });

  test("en nåstatus fra før månedsavslutningen er utdatert", () => {
    const saldoer = [{ kontoId: 1, dato: "2026-03-20", belop: 9000, kilde: "manuell" as const }];
    expect(naastatus({ kontoer, avslutning, saldoer, iDag: "2026-12-27" })).toMatchObject({ dato: null, nettoformue: 40000, endring: 0 });
  });

  test("avsluttede kontoer tas ikke med, og uten månedsavslutning er det ingen endring", () => {
    const medAvsluttet = [...kontoer.slice(0, 2), { id: 3, kategori: "gjeld" as const, avsluttet: "2026-04-02" }];
    const saldoer = [{ kontoId: 1, dato: "2026-04-05", belop: 11000, kilde: "manuell" as const }];
    expect(naastatus({ kontoer: medAvsluttet, avslutning: null, saldoer, iDag: "2026-12-27" })).toEqual({
      dato: "2026-04-05",
      saldoer: [{ kontoId: 1, belop: 11000, kilde: "manuell" }],
      nettoformue: 11000,
      endring: null,
    });
  });

  test("uten noen saldoer finnes det ingen nåstatus", () => {
    expect(naastatus({ kontoer, avslutning: null, saldoer: [], iDag: "2026-12-27" })).toBeNull();
  });
});

describe("hentedeSaldoer", () => {
  test("bare saldoene hentet fra banken, og gjeld som negativt beløp", () => {
    const kontoer = [
      { id: 1, navn: "Brukskonto", kategori: "bankinnskudd" as const },
      { id: 2, navn: "Kredittkort", kategori: "gjeld" as const },
      { id: 3, navn: "Sparekonto", kategori: "bankinnskudd" as const },
    ];
    const naa = {
      dato: "2026-12-27",
      nettoformue: 0,
      endring: null,
      saldoer: [
        { kontoId: 2, belop: 250, kilde: "hentet" as const },
        { kontoId: 1, belop: 1000, kilde: "hentet" as const },
        { kontoId: 3, belop: 500, kilde: "manuell" as const },
      ],
    };
    expect(hentedeSaldoer(naa, kontoer)).toEqual([
      { kontoId: 1, navn: "Brukskonto", belop: 1000 },
      { kontoId: 2, navn: "Kredittkort", belop: -250 },
    ]);
  });
});
