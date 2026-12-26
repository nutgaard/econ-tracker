import { notFound } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { hentFormuegrunnlag } from "@/db/formue";
import type { Konto } from "@/db/kontoer";
import { hentUtkast } from "@/db/utkast";
import { formuetabell } from "@/domain/formuetabell";
import { erGjeld, KATEGORIER, KATEGORINAVN } from "@/domain/konto";
import { erMaaned, forrigeMaaned, nesteMaaned } from "@/domain/maaned";
import { beskrivHull, type Hull } from "@/domain/utkast";
import { beregnMaaned, skalHaSaldo, type Maanedsresultat, type SaldoForUtregning } from "@/domain/utregning";
import { denneMaaneden } from "@/lib/tid";
import { Amount } from "@/ui/Amount";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { Card } from "@/ui/Card";
import { formatBelopForFelt, formatMaaned } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Percent } from "@/ui/Percent";
import { PageTitle } from "@/ui/PageTitle";
import { Row } from "@/ui/Row";
import { ShareBar } from "@/ui/ShareBar";
import { SourceBadge } from "@/ui/SourceBadge";
import { Status } from "@/ui/Status";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";
import { Warning } from "@/ui/Warning";
import { lagreSaldoerAction } from "./actions";

type SaldoradProps = {
  konto: Konto;
  /** En saldo du har ført eller overstyrt. Den står i feltet. */
  fort: SaldoForUtregning | null;
  /** Hentet eller utregnet saldo fra utkastet. Den gjelder når feltet står tomt. */
  automatisk: SaldoForUtregning | null;
  /** Hvorfor utkastet ikke kunne fylle ut saldoen. */
  hull: Hull | null;
  andel: number | null;
  mangler: boolean;
  ugyldig: boolean;
};

type HullhintProps = { hull: Hull };

function Hullhint({ hull }: HullhintProps) {
  const kilde = "kilde" in hull ? hull.kilde : null;
  return (
    <Muted small>
      {beskrivHull(hull)}
      {kilde && (
        <>
          {" · "}
          <TextLink href={kilde.lenke}>{kilde.navn}</TextLink>
        </>
      )}
    </Muted>
  );
}

function Saldorad({ konto, fort, automatisk, hull, andel, mangler, ugyldig }: SaldoradProps) {
  const kilde = fort ?? automatisk;
  return (
    <Tr>
      <Td>
        {konto.navn}
        <Muted small>{KATEGORINAVN[konto.kategori]}</Muted>
      </Td>
      <Td>{kilde ? <SourceBadge source={kilde.kilde} /> : mangler ? <Missing /> : <Muted>–</Muted>}</Td>
      <Td num>
        <Input
          name={`saldo-${konto.id}`}
          label={`Saldo for ${konto.navn}`}
          defaultValue={fort ? formatBelopForFelt(fort.belop) : ""}
          placeholder={
            automatisk ? formatBelopForFelt(automatisk.belop) : erGjeld(konto.kategori) ? "Restgjeld" : "Saldo"
          }
          amount
          invalid={ugyldig}
        />
        {!fort && hull && hull.type !== "manuell" && <Hullhint hull={hull} />}
      </Td>
      <Td>{andel === null ? <Muted>–</Muted> : <ShareBar share={andel} />}</Td>
    </Tr>
  );
}

type SummerProps = { resultat: Maanedsresultat };

function Summer({ resultat }: SummerProps) {
  return (
    <Table>
      <tbody>
        {KATEGORIER.map((k) => (
          <Tr key={k}>
            <Td>{KATEGORINAVN[k]}</Td>
            <Td num>
              <Amount value={erGjeld(k) ? -resultat.sumPerKategori[k] : resultat.sumPerKategori[k]} />
            </Td>
          </Tr>
        ))}
        <Tr sum>
          <Td>Sum eiendeler</Td>
          <Td num>
            <Amount value={resultat.sumEiendeler} />
          </Td>
        </Tr>
        <Tr>
          <Td>Sum gjeld</Td>
          <Td num>
            <Amount value={-resultat.sumGjeld} />
          </Td>
        </Tr>
        <Tr sum>
          <Td>Nettoformue</Td>
          <Td num>
            <Amount value={resultat.nettoformue} />
          </Td>
        </Tr>
        <Tr>
          <Td>Skattemessig formue</Td>
          <Td num>
            {resultat.skattemessigFormue === null ? (
              <Missing>Mangler formuesverdi for bolig</Missing>
            ) : (
              <Amount value={resultat.skattemessigFormue} />
            )}
          </Td>
        </Tr>
        <Tr>
          <Td>Belåningsgrad</Td>
          <Td num>{resultat.belaaningsgrad === null ? <Muted>–</Muted> : <Percent value={resultat.belaaningsgrad} />}</Td>
        </Tr>
      </tbody>
    </Table>
  );
}

export default async function MaanedPage({ params, searchParams }: PageProps<"/maned/[maaned]">) {
  await requireUser();
  const { maaned } = await params;
  if (!erMaaned(maaned)) notFound();
  const { ugyldig, lagret: erLagret } = await searchParams;
  const ugyldige = new Set(String(ugyldig ?? "").split(",").filter(Boolean).map(Number));

  const { kontoer, kontoerForUtregning, avslutninger, skattegrunnlag } = await hentFormuegrunnlag();
  const avslutning = avslutninger.find((a) => a.maaned === maaned);
  const lagrede = avslutning?.saldoer ?? [];
  const lagret = new Set(lagrede.map((s) => s.kontoId));
  const erFort = (s: SaldoForUtregning) => s.kilde === "manuell" || Boolean(s.overstyrt);
  const fortFor = new Map(lagrede.filter(erFort).map((s) => [s.kontoId, s]));
  // Utkastet lages når måneden er omme. For en tidligere måned viser vi det som
  // gjelder der feltet står tomt, og lagring skriver det inn (se actions.ts).
  const utkast = maaned < denneMaaneden() ? await hentUtkast(maaned) : null;
  // En lagret hentet eller utregnet saldo er det måneden viser. Ellers viser vi utkastet.
  const automatiskFor = new Map(
    [...(utkast?.utkast.saldoer ?? []), ...lagrede.filter((s) => !erFort(s))].map((s) => [s.kontoId, s]),
  );
  const hullFor = new Map((utkast?.utkast.hull ?? []).map((h) => [h.kontoId, h]));

  // Summer og «mangler» følger tabellen på oversikten.
  const rad = formuetabell({ kontoer: kontoerForUtregning, avslutninger, tilOgMed: maaned, skattegrunnlag }).find(
    (r) => r.maaned === maaned,
  );
  const resultat = rad?.resultat ?? beregnMaaned({ maaned, kontoer: [], saldoer: [] });
  const andelFor = new Map(resultat.kontoer.map((k) => [k.kontoId, k.andelAvFormue]));
  const mangler = new Set(resultat.mangler);

  // Skjemaet viser alle kontoer som var åpne i måneden, så historikk kan føres bakover i tid.
  const iSkjema = kontoer.filter(
    (k) => lagret.has(k.id) || skalHaSaldo({ id: k.id, kategori: k.kategori, avsluttet: k.avsluttet }, maaned),
  );

  return (
    <>
      <Row between>
        <ButtonLink href={`/maned/${forrigeMaaned(maaned)}`} variant="ghost">
          ← {formatMaaned(forrigeMaaned(maaned))}
        </ButtonLink>
        <PageTitle>{formatMaaned(maaned)}</PageTitle>
        <ButtonLink href={`/maned/${nesteMaaned(maaned)}`} variant="ghost">
          {formatMaaned(nesteMaaned(maaned))} →
        </ButtonLink>
      </Row>
      {ugyldige.size > 0 && <Warning>Noen beløp kunne ikke leses. Ingenting er lagret.</Warning>}
      <Card
        title="Saldoer"
        end={
          avslutning ? (
            <Status tone="ok">{erLagret ? "Lagret" : "Månedsavslutning finnes"}</Status>
          ) : (
            <Missing>Ingen månedsavslutning</Missing>
          )
        }
      >
        {iSkjema.length === 0 ? (
          <Muted>Ingen kontoer var åpne denne måneden.</Muted>
        ) : (
          <form action={lagreSaldoerAction.bind(null, maaned)}>
            <Table>
              <thead>
                <Tr>
                  <Th>Konto</Th>
                  <Th>Kilde</Th>
                  <Th num>Saldo</Th>
                  <Th>Andel av formue</Th>
                </Tr>
              </thead>
              <tbody>
                {iSkjema.map((k) => (
                  <Saldorad
                    key={k.id}
                    konto={k}
                    fort={fortFor.get(k.id) ?? null}
                    automatisk={automatiskFor.get(k.id) ?? null}
                    hull={hullFor.get(k.id) ?? null}
                    andel={andelFor.get(k.id) ?? null}
                    mangler={mangler.has(k.id)}
                    ugyldig={ugyldige.has(k.id)}
                  />
                ))}
              </tbody>
            </Table>
            <Row between>
              <Muted>
                Tomt felt fjerner saldoen, og en utregnet saldo gjelder da. Gjeld føres som positivt beløp.
              </Muted>
              <Button>Lagre</Button>
            </Row>
          </form>
        )}
      </Card>
      {avslutning && (
        <Card title="Summer">
          <Summer resultat={resultat} />
        </Card>
      )}
    </>
  );
}
