import { erGjeld } from "../../src/domain/konto";
import type { Kontotype } from "../../src/domain/kontotype";
import type { Verdsettelsesrabatt } from "../../src/domain/skatt";
import type { Aarsark, Kolonne, Kontrolltall, Periode } from "./aarsark";
import type { Fondskjop, Fondskjopsark, Fondsoversikt } from "./fondskjop";
import type { Kontooppsett, Oppsett } from "./oppsett";

/** En konto som skal finnes i appen. Kontoer kobles på navn. */
export type KontoImport = Omit<Kontooppsett, "navn"> & { navn: string; kontotype: Kontotype };

/** Saldo slik den lagres: positivt beløp også for gjeld, avrundet til øre. */
export type SaldoImport = { konto: string; belop: number };

export type FondstransaksjonImport = {
  konto: string;
  identifikator: string;
  dato: string;
  antall: number;
  andelskurs: number;
  /** Stabil nøkkel for transaksjonen, så en ny import ikke gir duplikater (se importnokler). */
  importnokkel: string;
};

/** Alt importen skal skrive, uten database-id-er. */
export type Importplan = {
  kontoer: KontoImport[];
  manedsavslutninger: { maaned: string; saldoer: SaldoImport[] }[];
  nastatuser: { dato: string; saldoer: SaldoImport[] }[];
  formuesverdier: { konto: string; aar: number; verdi: number }[];
  verdsettelsesrabatter: Verdsettelsesrabatt[];
  verdipapirer: Fondsoversikt[];
  fondstransaksjoner: FondstransaksjonImport[];
  /** Arkets egne summer per kolonne, for kontrollen. */
  kontrolltall: { periode: Periode; tall: Kontrolltall }[];
};

export type Importresultat =
  | { type: "ok"; plan: Importplan; advarsler: string[] }
  | { type: "feil"; feil: string[] };

const avrund = (n: number, desimaler: number) => Math.round(n * 10 ** desimaler) / 10 ** desimaler;

/** En andelskurs mer enn så mange ganger over eller under fondets median gir en advarsel. */
const KURSAVVIK = 3;

const periodetekst = (p: Periode) => (p.type === "maaned" ? p.maaned : `nåstatus ${p.dato}`);

const unike = <T>(verdier: readonly T[]) => [...new Set(verdier)];

const kontonavn = (oppsett: Oppsett, etikett: string) => oppsett.kontoer[etikett]?.navn ?? etikett;

/** Etiketten til kontoen en fondstransaksjon føres på: fra kontokolonnen om den er fylt ut, ellers `fondskonto`. */
const fondskontoFor = (oppsett: Oppsett, t: Fondskjop): string | undefined =>
  t.konto === undefined ? oppsett.fondskonto : oppsett.fondskontoer[t.konto];

/** `fondskonto` og kontoene i `fondskontoer` er fondskontoer, og en konto med kryptokilde er en kryptokonto. */
function kontoImport(oppsett: Oppsett, etikett: string): KontoImport {
  const { navn, ...resten } = oppsett.kontoer[etikett] as Kontooppsett;
  const erFondskonto = etikett === oppsett.fondskonto || Object.values(oppsett.fondskontoer).includes(etikett);
  const kontotype: Kontotype = resten.kryptokilde ? "krypto" : erFondskonto ? "fond" : "manuell";
  return { navn: navn ?? etikett, ...resten, kontotype };
}

function radfeil(oppsett: Oppsett, kolonner: readonly Kolonne[]): string[] {
  const rader = kolonner.flatMap((k) => k.saldoer.map((s) => ({ ...s, periode: k.periode })));
  const ukjente = unike(rader.filter((r) => !(r.etikett in oppsett.kontoer)).map((r) => r.etikett));
  const ikkeTomme = rader.filter((r) => oppsett.kontoer[r.etikett] === null && r.verdi !== 0);
  return [
    ...ukjente.map((e) => `Raden «${e}» står ikke i oppsettet (kontoer)`),
    ...ikkeTomme.map((r) => `Raden «${r.etikett}» hoppes over, men har en verdi i ${periodetekst(r.periode)}`),
  ];
}

function saldoer(oppsett: Oppsett, kolonne: Kolonne): SaldoImport[] {
  return kolonne.saldoer.flatMap(({ etikett, verdi }) => {
    const konto = oppsett.kontoer[etikett];
    if (!konto) return [];
    return [{ konto: kontonavn(oppsett, etikett), belop: avrund(erGjeld(konto.kategori) ? -verdi : verdi, 2) }];
  });
}

/** Formuesverdien per år på boligkontoen. Ulike verdier i samme år kan ikke lagres og gir feil. */
function formuesverdier(oppsett: Oppsett, ark: readonly Aarsark[]): { verdier: Importplan["formuesverdier"]; feil: string[] } {
  const boliger = Object.entries(oppsett.kontoer).filter(([, k]) => k?.kategori === "bolig");
  const perAar = ark.map((a) => ({ aar: a.aar, verdier: unike(a.kolonner.flatMap((k) => (k.formuesverdi === null ? [] : [k.formuesverdi]))) }));
  const medVerdi = perAar.filter((a) => a.verdier.length > 0);
  if (medVerdi.length === 0) return { verdier: [], feil: [] };
  if (boliger.length !== 1) return { verdier: [], feil: ["Arket har ligningsverdi, men oppsettet må ha nøyaktig én boligkonto"] };
  const konto = kontonavn(oppsett, boliger[0][0]);
  return {
    verdier: medVerdi.filter((a) => a.verdier.length === 1).map((a) => ({ konto, aar: a.aar, verdi: avrund(a.verdier[0], 2) })),
    feil: medVerdi.filter((a) => a.verdier.length > 1).map((a) => `Ligningsverdien varierer i løpet av ${a.aar}`),
  };
}

function rabatter(oppsett: Oppsett, ark: readonly Aarsark[]): { verdier: Verdsettelsesrabatt[]; feil: string[] } {
  const ukjente = unike(ark.flatMap((a) => a.rabatter.map((r) => r.etikett)).filter((e) => !(e in oppsett.rabatter)));
  const verdier = ark.flatMap((a) => [
    ...a.rabatter.flatMap((r) => {
      const eiendelstype = oppsett.rabatter[r.etikett];
      return eiendelstype ? [{ aar: a.aar, eiendelstype, sats: r.sats }] : [];
    }),
    ...Object.entries(oppsett.ekstraRabatter).map(([eiendelstype, sats]) => ({ aar: a.aar, eiendelstype, sats })),
  ]);
  return { verdier, feil: ukjente.map((e) => `Rabatten «${e}» står ikke i oppsettet (rabatter)`) };
}

function median(tall: readonly number[]): number {
  const sortert = [...tall].sort((a, b) => a - b);
  const midt = Math.floor(sortert.length / 2);
  return sortert.length % 2 ? sortert[midt] : (sortert[midt - 1] + sortert[midt]) / 2;
}

function kursadvarsler(transaksjoner: readonly Fondskjop[]): string[] {
  return transaksjoner.flatMap((t) => {
    const andre = transaksjoner.filter((u) => u.fond === t.fond && u !== t).map((u) => u.andelskurs);
    if (andre.length === 0) return [];
    const forhold = t.andelskurs / median(andre);
    return forhold > KURSAVVIK || forhold < 1 / KURSAVVIK
      ? [`Rad ${t.rad}: andelskursen er langt unna de andre kursene for «${t.fond}». Er fondet riktig?`]
      : [];
  });
}

/**
 * Nøkkelen er innholdet i raden og hvilken forekomst av like rader den er. Den
 * endres ikke når rader settes inn andre steder i arket, og to like kjøp samme
 * dag får hver sin nøkkel, så begge importeres.
 */
function medImportnokler(transaksjoner: readonly Omit<FondstransaksjonImport, "importnokkel">[]): FondstransaksjonImport[] {
  return transaksjoner.reduce<{ sett: Map<string, number>; ut: FondstransaksjonImport[] }>(
    ({ sett, ut }, t) => {
      const innhold = ["regneark", t.konto, t.identifikator, t.dato, t.antall, t.andelskurs].join("|");
      const nr = (sett.get(innhold) ?? 0) + 1;
      return { sett: sett.set(innhold, nr), ut: [...ut, { ...t, importnokkel: `${innhold}|${nr}` }] };
    },
    { sett: new Map(), ut: [] },
  ).ut;
}

function fondstransaksjoner(
  oppsett: Oppsett,
  fond: Fondskjopsark,
): { verdier: FondstransaksjonImport[]; kontoer: string[]; feil: string[]; advarsler: string[] } {
  const treffer = (r: Oppsett["rettelser"][number], t: Fondskjop) => r.dato === t.dato && r.fond === t.fond;
  const rettet = fond.transaksjoner.map((t) => {
    const rettelse = oppsett.rettelser.find((r) => treffer(r, t));
    return rettelse ? { ...t, fond: rettelse.nyttFond } : t;
  });
  const bom = oppsett.rettelser.filter((r) => !fond.transaksjoner.some((t) => treffer(r, t)));
  const identifikator = new Map(fond.verdipapirer.map((v) => [v.navn, v.identifikator]));
  const utenId = unike(rettet.filter((t) => !identifikator.has(t.fond)).map((t) => t.fond));
  const ukjenteKontoer = unike(rettet.filter((t) => fondskontoFor(oppsett, t) === undefined).map((t) => t.konto));
  const kontoer = unike(rettet.flatMap((t) => fondskontoFor(oppsett, t) ?? []));
  return {
    verdier: medImportnokler(
      rettet.flatMap((t) => {
        const id = identifikator.get(t.fond);
        const etikett = fondskontoFor(oppsett, t);
        return id && etikett
          ? [{ konto: kontonavn(oppsett, etikett), identifikator: id, dato: t.dato, antall: avrund(t.antall, 6), andelskurs: avrund(t.andelskurs, 6) }]
          : [];
      }),
    ),
    kontoer,
    feil: [
      ...ukjenteKontoer.map((k) => `Kontoen «${k}» i fondskjøpsarket finnes ikke i fondskontoer i oppsettet`),
      ...utenId.map((f) => `Fondet «${f}» har ingen identifikator i fondsoversiktene`),
      ...bom.map((r) => `Rettelsen for «${r.fond}» ${r.dato} treffer ingen transaksjon`),
    ],
    advarsler: kursadvarsler(rettet),
  };
}

/**
 * Gjør de tolkede arkene om til det som skal importeres: historiske saldoer slik
 * de står (ADR 0002), årsoppsummeringer som nåstatus, skattegrunnlaget og alle
 * fondstransaksjoner. Samler alle feil i stedet for å stoppe ved den første.
 */
export function lagImportplan(ark: readonly Aarsark[], fond: Fondskjopsark, oppsett: Oppsett): Importresultat {
  const kolonner = ark.flatMap((a) => a.kolonner);
  const skatt = formuesverdier(oppsett, ark);
  const satser = rabatter(oppsett, ark);
  const transaksjoner = fondstransaksjoner(oppsett, fond);
  const feil = [...radfeil(oppsett, kolonner), ...skatt.feil, ...satser.feil, ...transaksjoner.feil];
  if (feil.length > 0) return { type: "feil", feil };

  const brukte = unike([
    ...kolonner.flatMap((k) => k.saldoer.map((s) => s.etikett)).filter((e) => oppsett.kontoer[e]),
    ...transaksjoner.kontoer,
    ...Object.keys(oppsett.kontoer).filter((e) => skatt.verdier.some((f) => f.konto === kontonavn(oppsett, e))),
  ]);
  return {
    type: "ok",
    advarsler: transaksjoner.advarsler,
    plan: {
      kontoer: brukte.map((e) => kontoImport(oppsett, e)),
      manedsavslutninger: kolonner.flatMap(({ periode, ...k }) =>
        periode.type === "maaned" ? [{ maaned: periode.maaned, saldoer: saldoer(oppsett, { periode, ...k }) }] : [],
      ),
      nastatuser: kolonner.flatMap(({ periode, ...k }) =>
        periode.type === "nastatus" ? [{ dato: periode.dato, saldoer: saldoer(oppsett, { periode, ...k }) }] : [],
      ),
      formuesverdier: skatt.verdier,
      verdsettelsesrabatter: satser.verdier,
      verdipapirer: fond.verdipapirer,
      fondstransaksjoner: transaksjoner.verdier,
      kontrolltall: kolonner.map((k) => ({ periode: k.periode, tall: k.kontrolltall })),
    },
  };
}
