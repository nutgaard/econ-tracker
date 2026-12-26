import { requireUser } from "@/auth/current-user";
import { hentFondstransaksjoner, hentKurser, hentVerdipapirer } from "@/db/fond";
import { hentFormuegrunnlag } from "@/db/formue";
import { hentKryptobeholdninger } from "@/db/krypto";
import { hentIndekskurser } from "@/db/kurser";
import { hentUtkast } from "@/db/utkast";
import {
  guidesteg,
  kursfelt,
  lesSteg,
  medUtkast,
  nyeTransaksjoner,
  oppsummering,
  saldofelt,
  stegposisjon,
  type Steg,
} from "@/domain/guide";
import { forrigeMaaned } from "@/domain/maaned";
import { denneMaaneden } from "@/lib/tid";
import { lesUgyldige } from "@/lib/ugyldige";
import { Warning } from "@/ui/Warning";
import { Guidekort } from "./Guidekort";
import { KontrollSteg } from "./KontrollSteg";
import { KursSteg } from "./KursSteg";
import { Oppsummeringssteg } from "./Oppsummeringssteg";
import { SaldoSteg } from "./SaldoSteg";
import { TransaksjonSteg } from "./TransaksjonSteg";

/**
 * Guiden for månedsavslutning. Den gjelder alltid forrige måned og viser bare
 * hullene i utkastet. Steget står i adressen, og hvert steg lagrer det som er
 * ført og lager utkastet på nytt før det går videre.
 */
export default async function GuidePage({ searchParams }: PageProps<"/manedsavslutning">) {
  await requireUser();
  const maaned = forrigeMaaned(denneMaaneden());
  const params = await searchParams;
  const ugyldige = lesUgyldige(params.ugyldig);

  const [{ utkast, hull }, { kontoer, avslutninger }, verdipapirer, verdipapirkurser, btc, boligprisindeks, kryptobeholdninger, transaksjoner] =
    await Promise.all([
      hentUtkast(maaned),
      hentFormuegrunnlag(),
      hentVerdipapirer(),
      hentKurser(),
      hentIndekskurser("btc-nok"),
      hentIndekskurser("boligprisindeks"),
      hentKryptobeholdninger(),
      hentFondstransaksjoner(),
    ]);

  const fondskontoer = kontoer.filter((k) => k.kontotype === "fond" && k.avsluttet === null);
  const harFondskontoer = fondskontoer.length > 0;
  const alleSteg = guidesteg({ hull, harFondskontoer });
  const steg: Steg = lesSteg(params.steg, alleSteg);
  const posisjon = stegposisjon(alleSteg, steg);

  const kontonavn = new Map(kontoer.map((k) => [k.id, k.navn]));
  const forrige = avslutninger.find((a) => a.maaned === forrigeMaaned(maaned))?.saldoer ?? [];
  const lagrede = avslutninger.find((a) => a.maaned === maaned)?.saldoer ?? [];
  const denne = medUtkast(lagrede, utkast.saldoer);

  return (
    <>
      {ugyldige.size > 0 && <Warning>Noen felt kunne ikke leses. Ingenting er lagret.</Warning>}
      <Guidekort maaned={maaned} steg={steg} posisjon={posisjon}>
        {steg === "saldoer" && (
          <SaldoSteg
            felt={saldofelt(hull, forrige)}
            kontoer={new Map(kontoer.map((k) => [k.id, k]))}
            posisjon={posisjon}
            ugyldige={ugyldige}
          />
        )}
        {steg === "kurser" && (
          <KursSteg
            felt={kursfelt(hull, {
              sisteVirkedag: utkast.sisteVirkedag,
              verdipapirkurser,
              indekskurser: [...btc, ...boligprisindeks],
              kryptobeholdninger,
            })}
            maaned={maaned}
            sisteVirkedag={utkast.sisteVirkedag}
            kontonavn={kontonavn}
            fondsnavn={new Map(verdipapirer.map((v) => [v.id, v.navn]))}
            posisjon={posisjon}
            ugyldige={ugyldige}
          />
        )}
        {steg === "transaksjoner" && (
          <TransaksjonSteg
            nye={nyeTransaksjoner(transaksjoner, maaned)}
            utenTransaksjoner={hull.flatMap((h) => (h.type === "mangler transaksjoner" ? [h.kontoId] : []))}
            fondskontoer={fondskontoer}
            verdipapirer={verdipapirer}
            sisteVirkedag={utkast.sisteVirkedag}
            posisjon={posisjon}
            ugyldige={ugyldige}
          />
        )}
        {steg === "kontroll" && (
          <KontrollSteg
            automatiske={denne.filter((s) => s.kilde !== "manuell")}
            utregnet={new Map(utkast.saldoer.map((s) => [s.kontoId, s.belop]))}
            kontonavn={kontonavn}
            posisjon={posisjon}
            ugyldige={ugyldige}
          />
        )}
        {steg === "oppsummering" && (
          <Oppsummeringssteg
            oppsummering={oppsummering({ kontoer, forrige, denne })}
            kontonavn={kontonavn}
            hull={hull.length}
            bekreftelse={alleSteg.length === 1}
            harFondskontoer={harFondskontoer}
            posisjon={posisjon}
          />
        )}
      </Guidekort>
    </>
  );
}
