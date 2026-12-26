import { erKategori, type Kategori } from "../../src/domain/konto";
import { KRYPTOKILDER, type Kryptokilde } from "../../src/domain/krypto";

/** Hvordan en rad i årsarkene blir en konto. */
export type Kontooppsett = {
  /** Navnet på kontoen i appen. Mangler det, brukes radetiketten. */
  navn?: string;
  kategori: Kategori;
  eiendelstype?: string;
  pantIBolig?: boolean;
  kryptokilde?: Kryptokilde;
};

/**
 * Den lokale oppsettfila (JSON) som kobler arkets etiketter til appens begreper.
 * Den sjekkes ikke inn, fordi etikettene er eierens egne kontonavn.
 */
export type Oppsett = {
  /** Radetikett → konto. Null betyr at raden hoppes over (den må da være tom eller 0). */
  kontoer: Record<string, Kontooppsett | null>;
  /** Etikett i blokken «Verdisettingsrabatt» → eiendelstype. Null betyr at satsen ikke brukes. */
  rabatter: Record<string, string | null>;
  /** Eiendelstype → sats som legges inn for hvert år i arket (f.eks. løsøre, som arket holder utenfor). */
  ekstraRabatter: Record<string, number>;
  /** Radetiketten til kontoen fondstransaksjoner uten konto i fondskjøpsarket føres på. */
  fondskonto: string;
  /** Verdi i kontokolonnen i fondskjøpsarket (f.eks. «ASK») → radetiketten til kontoen transaksjonen føres på. */
  fondskontoer: Record<string, string>;
  /** Eiendelstypen med satsen arket brukte på krypto. Kontrollen venter nøyaktig krypto × denne satsen i avvik. */
  kryptorabatt: string;
  /** Feilførte fond i fondskjøpsarket: transaksjonen på datoen flyttes fra `fond` til `nyttFond`. */
  rettelser: { dato: string; fond: string; nyttFond: string }[];
};

type Objekt = Record<string, unknown>;

const erObjekt = (v: unknown): v is Objekt => typeof v === "object" && v !== null && !Array.isArray(v);

function krev(betingelse: boolean, melding: string): asserts betingelse {
  if (!betingelse) throw new Error(`Oppsettet: ${melding}`);
}

const valgfriTekst = (v: unknown) => v === undefined || typeof v === "string";

function lesKonto(etikett: string, verdi: unknown): Kontooppsett | null {
  if (verdi === null) return null;
  krev(erObjekt(verdi), `kontoen «${etikett}» må være et objekt eller null`);
  krev(erKategori(verdi.kategori), `kontoen «${etikett}» har ukjent kategori «${verdi.kategori}»`);
  krev(valgfriTekst(verdi.navn) && valgfriTekst(verdi.eiendelstype), `kontoen «${etikett}» har ugyldig navn eller eiendelstype`);
  krev(verdi.pantIBolig === undefined || typeof verdi.pantIBolig === "boolean", `pantIBolig på «${etikett}» må være true eller false`);
  krev(
    verdi.kryptokilde === undefined || KRYPTOKILDER.includes(verdi.kryptokilde as Kryptokilde),
    `kontoen «${etikett}» har ukjent kryptokilde «${verdi.kryptokilde}»`,
  );
  return verdi as Kontooppsett;
}

function lesRettelse(v: unknown): Oppsett["rettelser"][number] {
  krev(
    erObjekt(v) && typeof v.dato === "string" && typeof v.fond === "string" && typeof v.nyttFond === "string",
    "en rettelse må ha dato, fond og nyttFond",
  );
  return { dato: v.dato, fond: v.fond, nyttFond: v.nyttFond };
}

/** Sjekker og leser oppsettfila. Kaster med en forklaring om noe er galt. */
export function lesOppsett(json: unknown): Oppsett {
  krev(erObjekt(json), "må være et JSON-objekt");
  const { kontoer, rabatter, ekstraRabatter = {}, fondskonto, fondskontoer = {}, kryptorabatt, rettelser = [] } = json;
  krev(erObjekt(kontoer), "kontoer må være et objekt");
  krev(erObjekt(rabatter), "rabatter må være et objekt");
  krev(erObjekt(ekstraRabatter), "ekstraRabatter må være et objekt");
  krev(Array.isArray(rettelser), "rettelser må være en liste");
  krev(typeof fondskonto === "string" && erObjekt(kontoer[fondskonto]), "fondskonto må være etiketten til en konto i kontoer");
  krev(
    erObjekt(fondskontoer) && Object.values(fondskontoer).every((v) => typeof v === "string" && erObjekt(kontoer[v])),
    "fondskontoer må peke på etiketter til kontoer i kontoer",
  );
  krev(typeof kryptorabatt === "string", "kryptorabatt må være en eiendelstype");
  krev(
    Object.values(rabatter).every((v) => v === null || typeof v === "string"),
    "rabatter må peke på en eiendelstype eller null",
  );
  krev(
    Object.values(ekstraRabatter).every((v) => typeof v === "number" && v >= 0 && v <= 1),
    "ekstraRabatter må være satser mellom 0 og 1",
  );
  return {
    kontoer: Object.fromEntries(Object.entries(kontoer).map(([etikett, v]) => [etikett, lesKonto(etikett, v)])),
    rabatter: rabatter as Record<string, string | null>,
    ekstraRabatter: ekstraRabatter as Record<string, number>,
    fondskonto,
    fondskontoer: fondskontoer as Record<string, string>,
    kryptorabatt,
    rettelser: rettelser.map(lesRettelse),
  };
}
