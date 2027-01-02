import { describe, expect, test } from "bun:test";
import { medNokler, transaksjonsvindu, type Banktransaksjon } from "./transaksjon";

const kaffe: Banktransaksjon = {
  bankkonto: "brukskonto",
  bankId: "ref-1",
  dato: "2026-12-01",
  belop: -45,
  valuta: "NOK",
  tekst: "KAFFEBAR",
  renTekst: "Kaffebar",
  motpart: "Kaffebar",
  motkonto: null,
  typekode: "VARER",
};

describe("medNokler", () => {
  test("samme transaksjon gir samme nøkkel ved hver henting", () => {
    const [forste] = medNokler([kaffe]);
    const [andre] = medNokler([{ ...kaffe, motpart: "Kaffebar AS" }]);
    expect(forste.nokkel).toBe(andre.nokkel);
    expect(forste).toEqual({ ...kaffe, nokkel: forste.nokkel });
  });

  test("ulik konto, dato, beløp, tekst eller bankens referanse gir ulik nøkkel", () => {
    const varianter = [
      kaffe,
      { ...kaffe, bankkonto: "regningskonto" },
      { ...kaffe, dato: "2026-12-02" },
      { ...kaffe, belop: -46 },
      { ...kaffe, tekst: "KAFFEBAR 2" },
      { ...kaffe, bankId: "ref-2" },
    ];
    expect(new Set(medNokler(varianter).map((t) => t.nokkel)).size).toBe(varianter.length);
  });

  test("to like transaksjoner samme dag blir to, og blir de samme to neste gang", () => {
    const forste = medNokler([kaffe, kaffe]).map((t) => t.nokkel);
    expect(new Set(forste).size).toBe(2);
    expect(medNokler([kaffe, { ...kaffe, belop: -10 }, kaffe]).map((t) => t.nokkel)).toEqual([
      forste[0],
      expect.any(String),
      forste[1],
    ]);
  });
});

describe("transaksjonsvindu", () => {
  test("første henting går fem år tilbake, så den får all historikken banken gir", () => {
    expect(transaksjonsvindu({ historikkHentet: false }, "2026-12-31")).toEqual({ fra: "2021-12-31", til: "2026-12-31" });
  });

  test("senere hentinger tar et vindu på 30 dager bakover", () => {
    expect(transaksjonsvindu({ historikkHentet: true }, "2026-03-15")).toEqual({ fra: "2026-02-13", til: "2026-03-15" });
  });

  test("29. februar fem år tilbake blir 1. mars, så vinduet aldri går over fem år", () => {
    expect(transaksjonsvindu({ historikkHentet: false }, "2028-02-29").fra).toBe("2023-03-01");
  });
});
