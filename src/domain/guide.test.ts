import { describe, expect, test } from "bun:test";
import { guidesteg, kursfelt, lesGuideskjema, lesOverstyringer, lesSteg, medUtkast, nyeTransaksjoner, oppsummering, saldofelt, stegposisjon } from "./guide";
import type { Hull } from "./utkast";

const manuell: Hull = { kontoId: 1, type: "manuell" };
const manglerKurs: Hull = { kontoId: 2, type: "mangler kurs", maal: { verdipapirId: 7 }, kilde: null };

describe("guidesteg", () => {
  test("uten hull er guiden bare en bekreftelse", () => {
    expect(guidesteg({ hull: [], harFondskontoer: true })).toEqual(["oppsummering"]);
  });

  test("viser bare stegene det finnes hull for, og spør om fondstransaksjoner når det finnes fondskontoer", () => {
    expect(guidesteg({ hull: [manuell], harFondskontoer: false })).toEqual(["saldoer", "kontroll", "oppsummering"]);
    expect(guidesteg({ hull: [manglerKurs], harFondskontoer: true })).toEqual([
      "kurser",
      "transaksjoner",
      "kontroll",
      "oppsummering",
    ]);
  });

  test("en manglende beholdning hører til kurssteget", () => {
    const hull: Hull = { kontoId: 3, type: "mangler beholdning", kilde: null };
    expect(guidesteg({ hull: [hull], harFondskontoer: false })).toEqual(["kurser", "kontroll", "oppsummering"]);
  });
});

describe("stegposisjon", () => {
  const steg = guidesteg({ hull: [manuell, manglerKurs], harFondskontoer: true });

  test("gir nummer, antall og stegene før og etter", () => {
    expect(stegposisjon(steg, "kurser")).toEqual({ nummer: 2, antall: 5, forrige: "saldoer", neste: "transaksjoner" });
    expect(stegposisjon(steg, "saldoer")).toEqual({ nummer: 1, antall: 5, forrige: null, neste: "kurser" });
    expect(stegposisjon(steg, "oppsummering")).toEqual({ nummer: 5, antall: 5, forrige: "kontroll", neste: null });
  });

  test("et steg åpnet fra bekreftelsen fører tilbake til oppsummeringen", () => {
    expect(stegposisjon(["oppsummering"], "transaksjoner")).toEqual({
      nummer: null,
      antall: 1,
      forrige: "oppsummering",
      neste: "oppsummering",
    });
  });
});

describe("lesSteg", () => {
  test("starter på første steg når steget mangler eller er ukjent", () => {
    expect(lesSteg(undefined, ["kurser", "oppsummering"])).toBe("kurser");
    expect(lesSteg("tull", ["kurser", "oppsummering"])).toBe("kurser");
  });

  test("et kjent steg kan åpnes selv om det ikke er blant stegene", () => {
    expect(lesSteg("kontroll", ["oppsummering"])).toBe("kontroll");
  });
});

describe("bankkonto uten fersk saldo", () => {
  const manglerSaldo: Hull = { kontoId: 6, type: "mangler saldo", kilde: null };

  test("føres i saldosteget", () => {
    expect(guidesteg({ hull: [manglerSaldo], harFondskontoer: false })).toEqual(["saldoer", "kontroll", "oppsummering"]);
    expect(saldofelt([manglerSaldo], [{ kontoId: 6, belop: 300, kilde: "hentet" }])).toEqual([
      { kontoId: 6, navn: "saldo:6", gjenbruk: 300 },
    ]);
  });
});

describe("saldofelt", () => {
  test("ett felt per konto som føres manuelt, med saldoen fra forrige måned til gjenbruk", () => {
    const hull: Hull[] = [manuell, { kontoId: 4, type: "manuell" }, manglerKurs];
    const forrige = [
      { kontoId: 1, belop: 12000, kilde: "manuell" as const },
      { kontoId: 9, belop: 500, kilde: "manuell" as const },
    ];
    expect(saldofelt(hull, forrige)).toEqual([
      { kontoId: 1, navn: "saldo:1", gjenbruk: 12000 },
      { kontoId: 4, navn: "saldo:4", gjenbruk: null },
    ]);
  });
});

describe("kursfelt", () => {
  const kilde = { navn: "Euronext", lenke: "https://kurs.example.com", melding: "Kilden svarte 503" };
  const grunnlag = {
    sisteVirkedag: "2026-03-31",
    verdipapirkurser: [
      { verdipapirId: 7, dato: "2026-02-27", verdi: 101.5, kilde: "hentet" as const },
      { verdipapirId: 7, dato: "2026-03-12", verdi: 104.25, kilde: "hentet" as const },
    ],
    indekskurser: [
      { indeks: "boligprisindeks" as const, dato: "2026-02-01", verdi: 340.2, kilde: "hentet" as const },
    ],
    kryptobeholdninger: [{ kontoId: 5, dato: "2026-03-01", antall: 0.25, kilde: "hentet" as const }],
  };

  test("én kurs per mål selv om flere kontoer mangler den, og siste kjente verdi til gjenbruk", () => {
    const hull: Hull[] = [
      { kontoId: 2, type: "mangler kurs", maal: { verdipapirId: 7 }, kilde },
      { kontoId: 3, type: "mangler kurs", maal: { verdipapirId: 7 }, kilde },
      { kontoId: 6, type: "mangler kurs", maal: { indeks: "boligprisindeks" }, kilde: null },
      { kontoId: 8, type: "mangler kurs", maal: { indeks: "btc-nok" }, kilde: null },
    ];
    expect(kursfelt(hull, grunnlag)).toEqual([
      { type: "kurs", navn: "verdipapir:7", maal: { verdipapirId: 7 }, kontoer: [2, 3], gjenbruk: 104.25, kilde },
      {
        type: "kurs",
        navn: "indeks:boligprisindeks",
        maal: { indeks: "boligprisindeks" },
        kontoer: [6],
        gjenbruk: 340.2,
        kilde: null,
      },
      { type: "kurs", navn: "indeks:btc-nok", maal: { indeks: "btc-nok" }, kontoer: [8], gjenbruk: null, kilde: null },
    ]);
  });

  test("en manglende beholdning gir et beholdningsfelt med siste kjente beholdning", () => {
    const hull: Hull[] = [{ kontoId: 5, type: "mangler beholdning", kilde }, manuell];
    expect(kursfelt(hull, grunnlag)).toEqual([
      { type: "beholdning", navn: "beholdning:5", kontoId: 5, gjenbruk: 0.25, kilde },
    ]);
  });
});

describe("lesGuideskjema", () => {
  const dager = { maaned: "2026-03", sisteVirkedag: "2026-03-31" };

  test("saldoer føres manuelt, og kurser og beholdninger føres som manuelle på siste virkedag", () => {
    const lest = lesGuideskjema(
      [
        ["saldo:1", "12 500,50"],
        ["verdipapir:7", "104,25"],
        ["indeks:btc-nok", "650 000"],
        ["beholdning:5", "0,25"],
      ],
      dager,
    );
    expect(lest).toEqual({
      type: "ok",
      verdi: {
        saldoer: [{ kontoId: 1, type: "lagre", belop: 12500.5, kilde: "manuell" }],
        verdipapirkurser: [{ verdipapirId: 7, dato: "2026-03-31", verdi: 104.25, kilde: "manuell" }],
        indekskurser: [{ indeks: "btc-nok", dato: "2026-03-31", verdi: 650000, kilde: "manuell" }],
        kryptobeholdninger: [{ kontoId: 5, dato: "2026-03-31", antall: 0.25, kilde: "manuell" }],
      },
    });
  });

  test("boligprisindeksen er månedlig og dateres den første", () => {
    const lest = lesGuideskjema([["indeks:boligprisindeks", "341,7"]], dager);
    expect(lest.type === "ok" && lest.verdi.indekskurser).toEqual([
      { indeks: "boligprisindeks", dato: "2026-03-01", verdi: 341.7, kilde: "manuell" },
    ]);
  });

  test("tomme og ukjente felt hoppes over, så hullet står igjen", () => {
    expect(lesGuideskjema([["saldo:1", " "], ["annet", "5"]], dager)).toEqual({
      type: "ok",
      verdi: { saldoer: [], verdipapirkurser: [], indekskurser: [], kryptobeholdninger: [] },
    });
  });

  test("samler alle ugyldige felt: tekst, kurs som ikke er positiv og negativ beholdning", () => {
    const lest = lesGuideskjema(
      [
        ["saldo:1", "mye"],
        ["verdipapir:7", "0"],
        ["beholdning:5", "-1"],
        ["saldo:2", "100"],
      ],
      dager,
    );
    expect(lest).toEqual({ type: "feil", ugyldige: ["saldo:1", "verdipapir:7", "beholdning:5"] });
  });
});

describe("lesOverstyringer", () => {
  const automatiske = [
    { kontoId: 2, belop: 250000, kilde: "utregnet" as const },
    { kontoId: 3, belop: 4000000, kilde: "utregnet" as const, overstyrt: true },
    { kontoId: 4, belop: 80000, kilde: "hentet" as const },
  ];

  test("en verdi overstyrer saldoen og beholder kilden", () => {
    expect(lesOverstyringer([["overstyr:2", "249 000"], ["overstyr:4", "81000"]], automatiske)).toEqual({
      type: "ok",
      endringer: [
        { kontoId: 2, type: "lagre", belop: 249000, kilde: "utregnet", overstyrt: true },
        { kontoId: 4, type: "lagre", belop: 81000, kilde: "hentet", overstyrt: true },
      ],
    });
  });

  test("et tømt felt fjerner overstyringen, så utkastet regner ut saldoen igjen", () => {
    expect(lesOverstyringer([["overstyr:2", ""], ["overstyr:3", ""]], automatiske)).toEqual({
      type: "ok",
      endringer: [{ kontoId: 3, type: "fjern" }],
    });
  });

  test("felt for kontoer uten utregnet saldo hoppes over, og ugyldige beløp samles", () => {
    expect(lesOverstyringer([["overstyr:9", "100"], ["overstyr:2", "x"]], automatiske)).toEqual({
      type: "feil",
      ugyldige: ["overstyr:2"],
    });
  });
});

describe("oppsummering", () => {
  const kontoer = [
    { id: 1, kategori: "bankinnskudd" as const },
    { id: 2, kategori: "finansielle_investeringer" as const },
    { id: 3, kategori: "gjeld" as const },
    { id: 4, kategori: "losore" as const },
  ];

  test("endring per konto og i nettoformue, med gjeld som negativ verdi", () => {
    const forrige = [
      { kontoId: 1, belop: 10000, kilde: "manuell" as const },
      { kontoId: 2, belop: 50000, kilde: "utregnet" as const },
      { kontoId: 3, belop: 200000, kilde: "manuell" as const },
    ];
    const denne = [
      { kontoId: 1, belop: 12000, kilde: "manuell" as const },
      { kontoId: 2, belop: 48500, kilde: "utregnet" as const },
      { kontoId: 3, belop: 198000, kilde: "manuell" as const },
      { kontoId: 4, belop: 5000, kilde: "manuell" as const },
    ];
    expect(oppsummering({ kontoer, forrige, denne })).toEqual({
      rader: [
        { kontoId: 1, saldo: denne[0], forrige: 10000, denne: 12000, endring: 2000 },
        { kontoId: 2, saldo: denne[1], forrige: 50000, denne: 48500, endring: -1500 },
        { kontoId: 3, saldo: denne[2], forrige: -200000, denne: -198000, endring: 2000 },
        { kontoId: 4, saldo: denne[3], forrige: null, denne: 5000, endring: null },
      ],
      total: { forrige: -140000, denne: -132500, endring: 7500 },
    });
  });

  test("en konto som mangler saldo denne måneden står med null", () => {
    const forrige = [{ kontoId: 1, belop: 10000, kilde: "manuell" as const }];
    expect(oppsummering({ kontoer, forrige, denne: [] })).toEqual({
      rader: [{ kontoId: 1, saldo: null, forrige: 10000, denne: null, endring: null }],
      total: { forrige: 10000, denne: 0, endring: -10000 },
    });
  });
});

describe("medUtkast", () => {
  test("lagrede saldoer går foran utkastet, og utkastet fyller resten", () => {
    const lagrede = [{ kontoId: 1, belop: 100, kilde: "manuell" as const }];
    const utkast = [
      { kontoId: 1, belop: 90, kilde: "utregnet" as const },
      { kontoId: 2, belop: 50, kilde: "utregnet" as const },
    ];
    expect(medUtkast(lagrede, utkast)).toEqual([lagrede[0], utkast[1]]);
  });
});

describe("nyeTransaksjoner", () => {
  test("transaksjonene etter forrige månedsavslutning, nyeste først", () => {
    const t = (dato: string) => ({ kontoId: 2, verdipapirId: 7, dato, antall: 10, andelskurs: 100 });
    // Siste virkedag i februar 2026 er fredag 27.
    const transaksjoner = [t("2026-02-27"), t("2026-03-15"), t("2026-02-28"), t("2026-01-10")];
    expect(nyeTransaksjoner(transaksjoner, "2026-03")).toEqual([t("2026-03-15"), t("2026-02-28")]);
  });
});
