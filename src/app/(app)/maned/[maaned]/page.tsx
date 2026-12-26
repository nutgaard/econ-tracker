import { notFound } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { hentFormuegrunnlag } from "@/db/formue";
import type { Konto } from "@/db/kontoer";
import { boligsaldoer } from "@/domain/bolig";
import { fondssaldo, fondssaldoer } from "@/domain/fond";
import { formuetabell } from "@/domain/formuetabell";
import { erGjeld, KATEGORIER, KATEGORINAVN } from "@/domain/konto";
import { erMaaned, forrigeMaaned, nesteMaaned } from "@/domain/maaned";
import { beregnMaaned, skalHaSaldo, type Maanedsresultat, type SaldoForUtregning } from "@/domain/utregning";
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
import { Warning } from "@/ui/Warning";
import { lagreSaldoerAction } from "./actions";

type SaldoradProps = {
  konto: Konto;
  saldo: SaldoForUtregning | null;
  /** Utregnet saldo (f.eks. bolig) som gjelder når feltet står tomt. */
  utregnet: SaldoForUtregning | null;
  /** En fondskonto der saldoen ikke kan regnes ut fordi en andelskurs mangler. */
  manglerKurs: boolean;
  andel: number | null;
  mangler: boolean;
  ugyldig: boolean;
};

function Saldorad({ konto, saldo, utregnet, manglerKurs, andel, mangler, ugyldig }: SaldoradProps) {
  const kilde = saldo ?? utregnet;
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
          defaultValue={saldo ? formatBelopForFelt(saldo.belop) : ""}
          placeholder={
            utregnet ? formatBelopForFelt(utregnet.belop) : erGjeld(konto.kategori) ? "Restgjeld" : "Saldo"
          }
          amount
          invalid={ugyldig}
        />
        {manglerKurs && !saldo && <Muted small>Mangler andelskurs</Muted>}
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
  const { ugyldig, lagret } = await searchParams;
  const ugyldige = new Set(String(ugyldig ?? "").split(",").filter(Boolean).map(Number));

  const {
    kontoer,
    kontoerForUtregning,
    avslutninger,
    lagredeAvslutninger,
    skattegrunnlag,
    boliger,
    indekser,
    fondstransaksjoner,
    kurser,
  } = await hentFormuegrunnlag();
  // Skjemaet viser de førte saldoene. Utregnede saldoer gjelder der feltet står tomt.
  const avslutning = lagredeAvslutninger.find((a) => a.maaned === maaned);
  const saldoFor = new Map((avslutning?.saldoer ?? []).map((s) => [s.kontoId, s]));
  const fondskontoer = kontoer.filter((k) => k.fondskonto).map((k) => k.id);
  const utregnetFor = new Map(
    [...boligsaldoer({ maaned, boliger, indekser }), ...fondssaldoer(maaned, fondskontoer, fondstransaksjoner, kurser)].map(
      (s) => [s.kontoId, s],
    ),
  );
  const manglerKurs = new Set(
    fondskontoer.filter(
      (kontoId) => fondssaldo({ maaned, kontoId, transaksjoner: fondstransaksjoner, kurser }).type === "mangler kurs",
    ),
  );

  // Summer og «mangler» følger tabellen på oversikten.
  const rad = formuetabell({ kontoer: kontoerForUtregning, avslutninger, tilOgMed: maaned, skattegrunnlag }).find(
    (r) => r.maaned === maaned,
  );
  const resultat = rad?.resultat ?? beregnMaaned({ maaned, kontoer: [], saldoer: [] });
  const andelFor = new Map(resultat.kontoer.map((k) => [k.kontoId, k.andelAvFormue]));
  const mangler = new Set(resultat.mangler);

  // Skjemaet viser alle kontoer som var åpne i måneden, så historikk kan føres bakover i tid.
  const iSkjema = kontoer.filter(
    (k) => saldoFor.has(k.id) || skalHaSaldo({ id: k.id, kategori: k.kategori, avsluttet: k.avsluttet }, maaned),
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
            <Status tone="ok">{lagret ? "Lagret" : "Månedsavslutning finnes"}</Status>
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
                    saldo={saldoFor.get(k.id) ?? null}
                    utregnet={utregnetFor.get(k.id) ?? null}
                    manglerKurs={manglerKurs.has(k.id)}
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
