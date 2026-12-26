import { describe, expect, test } from "bun:test";
import type { Kursadapter, Kurspunkt } from "@/kilder/kursadapter";
import type { Beholdningsadapter } from "@/kilder/beholdningsadapter";
import type { Fondstransaksjon } from "./fond";
import { kjorBeholdningshenting, kjorKurshenting } from "@/kilder/henting";
import { kildestatuser, type Hentejobb } from "./kurshenting";
import { kontoFor } from "./testdata";
import type { KontoForUtregning } from "./utregning";
import { beskrivHull, gjenstaaendeHull, lagUtkast, utkastendringer, type Utkast, type UtkastInput } from "./utkast";

const kilde = (navn: string, kurser: Kurspunkt[]): Kursadapter => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => kurser,
});

const feilende = (navn: string): Kursadapter => ({
  navn,
  lenke: `https://${navn}.example.com`,
  hent: async () => {
    throw new Error("Kilden svarte 503");
  },
});

/** Kjører de falske adapterne slik cron gjør, og gir kursene og kildestatusene utkastet bygger på. */
async function hent(jobber: Hentejobb[]) {
  const resultat = await kjorKurshenting(jobber, { fra: "2026-03-01", til: "2026-04-10" });
  return {
    verdipapirkurser: resultat.verdipapirkurser,
    indekskurser: resultat.indekskurser,
    kildestatuser: kildestatuser(jobber, resultat.feil),
  };
}

const konto = (id: number, ekstra: Partial<KontoForUtregning> = {}) => kontoFor(id, "finansielle_investeringer", ekstra);

const tomt: Omit<UtkastInput, "maaned"> = {
  kontoer: [],
  boliger: [],
  fondstransaksjoner: [],
  verdipapirkurser: [],
  indekskurser: [],
  kryptobeholdninger: [],
  kildestatuser: [],
};

const kjop = (kontoId: number, verdipapirId: number, antall: number): Fondstransaksjon => ({
  kontoId,
  verdipapirId,
  dato: "2026-01-15",
  antall,
  andelskurs: 100,
});

describe("lagUtkast", () => {
  test("regner ut fondssaldoen som beholdning × andelskurs fra siste virkedag", async () => {
    // Mars 2026 slutter på en tirsdag, så siste virkedag er 31.
    const hentet = await hent([
      {
        maal: { verdipapirId: 7 },
        kilde: kilde("fond", [
          { dato: "2026-03-30", verdi: 110 },
          { dato: "2026-03-31", verdi: 120 },
          { dato: "2026-04-01", verdi: 130 },
        ]),
      },
    ]);
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      maaned: "2026-03",
      kontoer: [konto(1, { kontotype: "fond" })],
      fondstransaksjoner: [kjop(1, 7, 10)],
    });
    expect(utkast.sisteVirkedag).toBe("2026-03-31");
    expect(utkast.saldoer).toEqual([{ kontoId: 1, belop: 1200, kilde: "utregnet" }]);
    expect(utkast.hull).toEqual([]);
  });

  test("velger kursen fra siste virkedag før påske, ikke fra helligdagene etter", async () => {
    // Påsken 2024 tar 28. og 29. mars, så siste virkedag i mars er onsdag 27.
    const hentet = await hent([
      {
        maal: { verdipapirId: 7 },
        kilde: kilde("fond", [
          { dato: "2024-03-26", verdi: 90 },
          { dato: "2024-03-27", verdi: 100 },
          { dato: "2024-03-28", verdi: 999 },
          { dato: "2024-04-02", verdi: 130 },
        ]),
      },
    ]);
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      maaned: "2024-03",
      kontoer: [konto(1, { kontotype: "fond" })],
      fondstransaksjoner: [{ ...kjop(1, 7, 10), dato: "2024-01-15" }],
    });
    expect(utkast.sisteVirkedag).toBe("2024-03-27");
    expect(utkast.saldoer).toEqual([{ kontoId: 1, belop: 1000, kilde: "utregnet" }]);
  });

  test("melder hull med lenke og feilmelding når kilden for andelskursen feiler", async () => {
    const hentet = await hent([{ maal: { verdipapirId: 7 }, kilde: feilende("fond") }]);
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      maaned: "2026-03",
      kontoer: [konto(1, { kontotype: "fond" })],
      fondstransaksjoner: [kjop(1, 7, 10)],
    });
    expect(utkast.saldoer).toEqual([]);
    expect(utkast.hull).toEqual([
      {
        kontoId: 1,
        type: "mangler kurs",
        maal: { verdipapirId: 7 },
        kilde: { navn: "fond", lenke: "https://fond.example.com", melding: "Kilden svarte 503" },
      },
    ]);
  });

  test("bruker ikke en gammel kurs når kilden har feilet de siste dagene", async () => {
    const hentet = await hent([{ maal: { verdipapirId: 7 }, kilde: feilende("fond") }]);
    const gammel = { verdipapirId: 7, dato: "2026-03-20", verdi: 100, kilde: "hentet" as const };
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      verdipapirkurser: [gammel],
      maaned: "2026-03",
      kontoer: [konto(1, { kontotype: "fond" })],
      fondstransaksjoner: [kjop(1, 7, 10)],
    });
    expect(utkast.saldoer).toEqual([]);
    expect(utkast.hull.map((h) => h.type)).toEqual(["mangler kurs"]);
  });

  test("godtar en kurs fra noen dager før siste virkedag, f.eks. når fondet publiserer sent", async () => {
    const hentet = await hent([{ maal: { verdipapirId: 7 }, kilde: kilde("fond", [{ dato: "2026-03-26", verdi: 100 }]) }]);
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      maaned: "2026-03",
      kontoer: [konto(1, { kontotype: "fond" })],
      fondstransaksjoner: [kjop(1, 7, 10)],
    });
    expect(utkast.saldoer).toEqual([{ kontoId: 1, belop: 1000, kilde: "utregnet" }]);
  });

  describe("kryptokonto", () => {
    const beholdning = (antall: number): Beholdningsadapter => ({
      navn: "lommebok",
      lenke: "https://lommebok.example.com",
      hent: async () => antall,
    });
    const nede: Beholdningsadapter = {
      navn: "lommebok",
      lenke: "https://lommebok.example.com",
      hent: async () => {
        throw new Error("Ugyldig nøkkel");
      },
    };

    /** Beholdningen hentes av cron på siste virkedag, og BTC/NOK hentes for hele perioden. */
    async function hentKrypto(lommebok: Beholdningsadapter, btc: Kursadapter) {
      const beholdningsjobber = [{ maal: { kontoId: 2 }, kilde: lommebok }];
      const beholdninger = await kjorBeholdningshenting(beholdningsjobber, "2026-01-30");
      const kurser = await hent([{ maal: { indeks: "btc-nok" }, kilde: btc }]);
      return {
        ...kurser,
        kryptobeholdninger: beholdninger.beholdninger,
        kildestatuser: [...kurser.kildestatuser, ...kildestatuser(beholdningsjobber, beholdninger.feil)],
      };
    }

    // Januar 2026 slutter på en lørdag, så siste virkedag er fredag 30. BTC handles også i helgen.
    const btc = kilde("btc", [
      { dato: "2026-01-30", verdi: 1000 },
      { dato: "2026-01-31", verdi: 2000 },
    ]);

    test("regner ut saldoen som beholdning × BTC/NOK fra siste virkedag", async () => {
      const utkast = lagUtkast({
        ...tomt,
        ...(await hentKrypto(beholdning(0.5), btc)),
        maaned: "2026-01",
        kontoer: [konto(2, { kontotype: "krypto" })],
      });
      expect(utkast.saldoer).toEqual([{ kontoId: 2, belop: 500, kilde: "utregnet" }]);
    });

    test("melder hull med lenke når beholdningen ikke kunne hentes", async () => {
      const utkast = lagUtkast({
        ...tomt,
        ...(await hentKrypto(nede, btc)),
        maaned: "2026-01",
        kontoer: [konto(2, { kontotype: "krypto" })],
      });
      expect(utkast.saldoer).toEqual([]);
      expect(utkast.hull).toEqual([
        {
          kontoId: 2,
          type: "mangler beholdning",
          kilde: { navn: "lommebok", lenke: "https://lommebok.example.com", melding: "Ugyldig nøkkel" },
        },
      ]);
    });

    test("melder hull for BTC/NOK når kursen ikke kunne hentes", async () => {
      const utkast = lagUtkast({
        ...tomt,
        ...(await hentKrypto(beholdning(0.5), feilende("btc"))),
        maaned: "2026-01",
        kontoer: [konto(2, { kontotype: "krypto" })],
      });
      expect(utkast.hull).toEqual([
        {
          kontoId: 2,
          type: "mangler kurs",
          maal: { indeks: "btc-nok" },
          kilde: { navn: "btc", lenke: "https://btc.example.com", melding: "Kilden svarte 503" },
        },
      ]);
    });

    test("en manuelt ført beholdning gjelder selv om den er gammel", async () => {
      const utkast = lagUtkast({
        ...tomt,
        ...(await hent([{ maal: { indeks: "btc-nok" }, kilde: btc }])),
        kryptobeholdninger: [{ kontoId: 2, dato: "2025-06-01", antall: 2, kilde: "manuell" }],
        maaned: "2026-01",
        kontoer: [konto(2, { kontotype: "krypto" })],
      });
      expect(utkast.saldoer).toEqual([{ kontoId: 2, belop: 2000, kilde: "utregnet" }]);
    });

    test("en gammel hentet beholdning gir hull, siden kilden da har feilet en stund", async () => {
      const utkast = lagUtkast({
        ...tomt,
        ...(await hent([{ maal: { indeks: "btc-nok" }, kilde: btc }])),
        kryptobeholdninger: [{ kontoId: 2, dato: "2026-01-02", antall: 2, kilde: "hentet" }],
        maaned: "2026-01",
        kontoer: [konto(2, { kontotype: "krypto" })],
      });
      expect(utkast.hull.map((h) => h.type)).toEqual(["mangler beholdning"]);
    });
  });

  describe("bolig", () => {
    const bolig = { kontoId: 3, kjopesum: 1_000_000, indeksVedKjop: 100 };
    const boligkonto = konto(3, { kategori: "bolig", kontotype: "bolig" });

    test("regner ut markedsverdien med boligprisindeksen for måneden", async () => {
      const hentet = await hent([
        {
          maal: { indeks: "boligprisindeks" },
          kilde: kilde("indeks", [
            { dato: "2026-02-01", verdi: 110 },
            { dato: "2026-03-01", verdi: 120 },
          ]),
        },
      ]);
      const utkast = lagUtkast({ ...tomt, ...hentet, maaned: "2026-03", kontoer: [boligkonto], boliger: [bolig] });
      expect(utkast.saldoer).toEqual([{ kontoId: 3, belop: 1_200_000, kilde: "utregnet" }]);
    });

    test("melder hull med lenke når indeksen for måneden mangler", async () => {
      const hentet = await hent([{ maal: { indeks: "boligprisindeks" }, kilde: feilende("indeks") }]);
      const utkast = lagUtkast({ ...tomt, ...hentet, maaned: "2026-03", kontoer: [boligkonto], boliger: [bolig] });
      expect(utkast.hull).toEqual([
        {
          kontoId: 3,
          type: "mangler kurs",
          maal: { indeks: "boligprisindeks" },
          kilde: { navn: "indeks", lenke: "https://indeks.example.com", melding: "Kilden svarte 503" },
        },
      ]);
    });

    test("en boligkonto uten kjøpesum må føres manuelt", () => {
      const utkast = lagUtkast({ ...tomt, maaned: "2026-03", kontoer: [boligkonto] });
      expect(utkast.hull).toEqual([{ kontoId: 3, type: "manuell" }]);
    });

    test("en bolig med kilde manuell føres manuelt selv om kjøpesummen er ført", () => {
      const utkast = lagUtkast({ ...tomt, maaned: "2026-03", kontoer: [{ ...boligkonto, kontotype: "manuell" }], boliger: [bolig] });
      expect(utkast.hull).toEqual([{ kontoId: 3, type: "manuell" }]);
    });
  });

  test("utelater kontoer som ikke har startet ennå", () => {
    const utkast = lagUtkast({
      ...tomt,
      maaned: "2026-03",
      kontoer: [konto(4, { kategori: "bankinnskudd", fraMaaned: "2026-04" }), konto(5, { kategori: "bankinnskudd", fraMaaned: "2026-03" })],
    });
    expect(utkast.hull).toEqual([{ kontoId: 5, type: "manuell" }]);
  });

  test("melder hull for kontoer uten automatisk kilde, som bankinnskudd og gjeld", () => {
    const utkast = lagUtkast({
      ...tomt,
      maaned: "2026-03",
      kontoer: [konto(4, { kategori: "bankinnskudd" }), konto(5, { kategori: "gjeld" })],
    });
    expect(utkast.saldoer).toEqual([]);
    expect(utkast.hull).toEqual([
      { kontoId: 4, type: "manuell" },
      { kontoId: 5, type: "manuell" },
    ]);
  });

  test("utelater kontoer som er avsluttet i måneden eller før", async () => {
    const hentet = await hent([{ maal: { verdipapirId: 7 }, kilde: kilde("fond", [{ dato: "2026-03-31", verdi: 100 }]) }]);
    const utkast = lagUtkast({
      ...tomt,
      ...hentet,
      maaned: "2026-03",
      kontoer: [
        konto(1, { kontotype: "fond", avsluttet: "2026-03-15" }),
        konto(4, { kategori: "bankinnskudd", avsluttet: "2026-01-31" }),
        konto(5, { kategori: "bankinnskudd", avsluttet: "2026-04-02" }),
      ],
      fondstransaksjoner: [kjop(1, 7, 10)],
    });
    expect(utkast.saldoer).toEqual([]);
    expect(utkast.hull).toEqual([{ kontoId: 5, type: "manuell" }]);
  });

  test("en fondskonto uten fondstransaksjoner blir et hull, ikke en saldo på 0", () => {
    const utkast = lagUtkast({ ...tomt, maaned: "2026-03", kontoer: [konto(1, { kontotype: "fond" })] });
    expect(utkast.saldoer).toEqual([]);
    expect(utkast.hull).toEqual([{ kontoId: 1, type: "mangler transaksjoner" }]);
  });
});

describe("utkastendringer", () => {
  const utkast: Utkast = {
    maaned: "2026-03",
    sisteVirkedag: "2026-03-31",
    saldoer: [
      { kontoId: 1, belop: 1200, kilde: "utregnet" },
      { kontoId: 2, belop: 500, kilde: "utregnet" },
    ],
    hull: [
      { kontoId: 3, type: "manuell" },
      { kontoId: 4, type: "mangler kurs", maal: { verdipapirId: 7 }, kilde: null },
    ],
  };

  test("lagrer utregnede saldoer for kontoer som ikke har noen saldo", () => {
    expect(utkastendringer(utkast, [])).toEqual({ lagre: utkast.saldoer, fjern: [] });
  });

  test("overskriver ikke en saldo du har ført eller overstyrt", () => {
    const endringer = utkastendringer(utkast, [
      { kontoId: 1, kilde: "manuell", overstyrt: false },
      { kontoId: 2, kilde: "utregnet", overstyrt: true },
    ]);
    expect(endringer).toEqual({ lagre: [], fjern: [] });
  });

  test("erstatter en tidligere utregnet saldo med den nye", () => {
    const endringer = utkastendringer(utkast, [{ kontoId: 1, kilde: "utregnet", overstyrt: false }]);
    expect(endringer.lagre).toEqual(utkast.saldoer);
  });

  test("fjerner en tidligere utregnet saldo som nå er et hull, men aldri en ført saldo", () => {
    const endringer = utkastendringer(utkast, [
      { kontoId: 3, kilde: "manuell", overstyrt: false },
      { kontoId: 4, kilde: "utregnet", overstyrt: false },
      { kontoId: 9, kilde: "hentet", overstyrt: false },
    ]);
    expect(endringer.fjern).toEqual([4, 9]);
  });

  test("gir samme resultat når utkastet lages på nytt", () => {
    const lagrede = [
      { kontoId: 3, kilde: "manuell" as const, overstyrt: false },
      ...utkastendringer(utkast, []).lagre.map((s) => ({ kontoId: s.kontoId, kilde: s.kilde, overstyrt: false })),
    ];
    expect(utkastendringer(utkast, lagrede)).toEqual({ lagre: utkast.saldoer, fjern: [] });
  });
});

describe("gjenstaaendeHull", () => {
  test("viser bare hull for kontoer som fortsatt mangler saldo", () => {
    const utkast: Utkast = {
      maaned: "2026-03",
      sisteVirkedag: "2026-03-31",
      saldoer: [],
      hull: [
        { kontoId: 3, type: "manuell" },
        { kontoId: 4, type: "manuell" },
      ],
    };
    expect(gjenstaaendeHull(utkast, [{ kontoId: 3, kilde: "manuell", overstyrt: false }])).toEqual([
      { kontoId: 4, type: "manuell" },
    ]);
  });
});

describe("beskrivHull", () => {
  test.each([
    [{ kontoId: 1, type: "manuell" } as const, "Føres manuelt"],
    [{ kontoId: 1, type: "mangler kurs", maal: { verdipapirId: 7 }, kilde: null } as const, "Mangler andelskurs"],
    [{ kontoId: 1, type: "mangler kurs", maal: { indeks: "btc-nok" }, kilde: null } as const, "Mangler BTC/NOK"],
    [{ kontoId: 1, type: "mangler kurs", maal: { indeks: "boligprisindeks" }, kilde: null } as const, "Mangler boligprisindeks"],
    [{ kontoId: 1, type: "mangler beholdning", kilde: null } as const, "Mangler beholdning"],
    [{ kontoId: 1, type: "mangler transaksjoner" } as const, "Mangler fondstransaksjoner"],
  ])("%o → %s", (hull, tekst) => {
    expect(beskrivHull(hull)).toBe(tekst);
  });
});
