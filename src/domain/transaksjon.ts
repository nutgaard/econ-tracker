// Transaksjonene fra banken (ADR 0006): hvilken nøkkel en transaksjon lagres
// under, og hvor langt tilbake en henting går.
import { createHash } from "node:crypto";
import type { Periode } from "@/kilder/kursadapter";
import { hentingsperiode } from "./kurshenting";

/** En bokført transaksjon slik banken oppgir den. Beløpet er negativt når penger går ut. */
export type Banktransaksjon = {
  /** Bankens nøkkel for kontoen transaksjonen står på. */
  bankkonto: string;
  /** Bankens `nonUniqueId`. Ikke unik alene, men skiller transaksjoner som ellers er like. */
  bankId: string | null;
  /** «ÅÅÅÅ-MM-DD» i norsk tid. */
  dato: string;
  belop: number;
  valuta: string;
  /** Bankens rå tekst. Inngår i nøkkelen, så den må være den samme ved hver henting. */
  tekst: string;
  /** Bankens rensede tekst, uten kortnummer, dato og kurs. Den vises når den finnes. */
  renTekst: string | null;
  motpart: string | null;
  /** Kontonummeret til motparten, når banken oppgir det. Gis aldri til en språkmodell. */
  motkonto: string | null;
  typekode: string | null;
};

/** En transaksjon med nøkkelen den lagres under. */
export type Transaksjon = Banktransaksjon & { nokkel: string };

/**
 * Banken har ingen varig ID (`id` er kryptert og byttes), så nøkkelen lages av
 * det som ikke endrer seg: konto, bankens referanse, dato, beløp og tekst. To
 * like transaksjoner samme dag nummereres i den rekkefølgen banken gir dem.
 * En henting dekker alltid hele dager, så de får samme nummer neste gang.
 */
export function medNokler(transaksjoner: readonly Banktransaksjon[]): Transaksjon[] {
  const sett = new Map<string, number>();
  return transaksjoner.map((t) => {
    const grunnlag = JSON.stringify([t.bankkonto, t.bankId, t.dato, t.belop, t.tekst]);
    const nummer = sett.get(grunnlag) ?? 0;
    sett.set(grunnlag, nummer + 1);
    const nokkel = createHash("sha256").update(`${grunnlag}#${nummer}`).digest("base64url");
    return { ...t, nokkel };
  });
}

/** Banken gir høyst fem års historikk (ADR 0006). */
const HISTORIKK_AAR = 5;
/** Bokføringen kan komme noen dager etter kjøpet, så den daglige jobben ser en måned tilbake. */
const VINDU_DAGER = 30;

/** Datoene en henting dekker, til og med i dag. Første henting tar all historikken. */
export function transaksjonsvindu({ historikkHentet }: { historikkHentet: boolean }, iDag: string): Periode {
  if (historikkHentet) return hentingsperiode(iDag, VINDU_DAGER);
  const [aar, mnd, dag] = iDag.split("-").map(Number);
  // Banken avviser en fromDate mer enn fem år tilbake (400). 29. februar et år
  // uten skuddår blir derfor 1. mars, ikke 28. februar.
  const fra = new Date(Date.UTC(aar - HISTORIKK_AAR, mnd - 1, dag));
  return { fra: fra.toISOString().slice(0, 10), til: iDag };
}
