import { notFound } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { hentFondstransaksjoner, hentKurser } from "@/db/fond";
import { hentKontoer, tilUtregning, type Konto } from "@/db/kontoer";
import { hentManedsavslutninger } from "@/db/manedsavslutninger";
import { fondssaldo, type Fondssaldo } from "@/domain/fond";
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
  /** Satt for fondskontoer: saldoen regnet ut fra beholdning × andelskurs. */
  utregnet: Fondssaldo | null;
  andel: number | null;
  mangler: boolean;
  ugyldig: boolean;
};

function Saldorad({ konto, saldo, utregnet, andel, mangler, ugyldig }: SaldoradProps) {
  return (
    <Tr>
      <Td>
        {konto.navn}
        <Muted small>{KATEGORINAVN[konto.kategori]}</Muted>
      </Td>
      <Td>
        {utregnet?.type === "utregnet" ? (
          <SourceBadge source="utregnet" />
        ) : saldo ? (
          <SourceBadge source={saldo.kilde} />
        ) : mangler ? (
          <Missing />
        ) : (
          <Muted>–</Muted>
        )}
      </Td>
      <Td num>
        {utregnet?.type === "utregnet" ? (
          <Amount value={utregnet.belop} />
        ) : (
          <>
            <Input
              name={`saldo-${konto.id}`}
              label={`Saldo for ${konto.navn}`}
              defaultValue={saldo ? formatBelopForFelt(saldo.belop) : ""}
              placeholder={erGjeld(konto.kategori) ? "Restgjeld" : "Saldo"}
              amount
              invalid={ugyldig}
            />
            {utregnet?.type === "mangler kurs" && <Muted small>Mangler andelskurs, så saldoen føres for hånd</Muted>}
          </>
        )}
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

  const [kontoer, avslutninger, transaksjoner, kurser] = await Promise.all([
    hentKontoer(),
    hentManedsavslutninger(),
    hentFondstransaksjoner(),
    hentKurser(),
  ]);
  const avslutning = avslutninger.find((a) => a.maaned === maaned);
  const saldoer = avslutning?.saldoer ?? [];
  const saldoFor = new Map(saldoer.map((s) => [s.kontoId, s]));

  // Summer og «mangler» følger tabellen på oversikten.
  const rad = formuetabell({ kontoer: kontoer.map(tilUtregning), avslutninger, tilOgMed: maaned }).find(
    (r) => r.maaned === maaned,
  );
  const resultat = rad?.resultat ?? beregnMaaned({ maaned, kontoer: [], saldoer: [] });
  const andelFor = new Map(resultat.kontoer.map((k) => [k.kontoId, k.andelAvFormue]));
  const mangler = new Set(resultat.mangler);

  // Skjemaet viser alle kontoer som var åpne i måneden, så historikk kan føres bakover i tid.
  const iSkjema = kontoer.filter(
    (k) => saldoFor.has(k.id) || skalHaSaldo({ id: k.id, kategori: k.kategori, avsluttet: k.avsluttet }, maaned),
  );

  const utregnetFor = new Map(
    iSkjema
      .filter((k) => k.fondskonto)
      .map((k) => [k.id, fondssaldo({ maaned, kontoId: k.id, lagret: saldoFor.get(k.id) ?? null, transaksjoner, kurser })]),
  );
  const harUtregnede = [...utregnetFor.values()].some((u) => u.type === "utregnet");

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
                    andel={andelFor.get(k.id) ?? null}
                    mangler={mangler.has(k.id)}
                    ugyldig={ugyldige.has(k.id)}
                  />
                ))}
              </tbody>
            </Table>
            <Row between>
              <Muted>
                Tomt felt fjerner saldoen. Gjeld føres som positivt beløp.
                {harUtregnede && " Utregnede saldoer lagres sammen med resten."}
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
