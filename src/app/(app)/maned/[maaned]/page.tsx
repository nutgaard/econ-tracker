import { notFound } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { hentFormuegrunnlag } from "@/db/formue";
import { hentUtkast } from "@/db/utkast";
import { formuetabell } from "@/domain/formuetabell";
import { erMaaned, forrigeMaaned, nesteMaaned } from "@/domain/maaned";
import { saldorader } from "@/domain/maanedsskjema";
import { saldofeltnavn } from "@/domain/saldoskjema";
import { beregnMaaned } from "@/domain/utregning";
import { denneMaaneden } from "@/lib/tid";
import { lesUgyldige } from "@/lib/ugyldige";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { Card } from "@/ui/Card";
import { formatMaaned } from "@/ui/format";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { PageTitle } from "@/ui/PageTitle";
import { Row } from "@/ui/Row";
import { Status } from "@/ui/Status";
import { Table, Th, Tr } from "@/ui/Table";
import { Warning } from "@/ui/Warning";
import { lagreSaldoerAction } from "./actions";
import { Saldorad } from "./Saldorad";
import { Summer } from "./Summer";

export default async function MaanedPage({ params, searchParams }: PageProps<"/maned/[maaned]">) {
  await requireUser();
  const { maaned } = await params;
  if (!erMaaned(maaned)) notFound();
  const { ugyldig, lagret: erLagret } = await searchParams;
  const ugyldige = lesUgyldige(ugyldig);

  const { kontoer, kontoerForUtregning, avslutninger, skattegrunnlag } = await hentFormuegrunnlag();
  const avslutning = avslutninger.find((a) => a.maaned === maaned);
  // Utkastet lages når måneden er omme. For en tidligere måned viser vi det som
  // gjelder der feltet står tomt, og lagring skriver det inn (se actions.ts).
  const utkast = maaned < denneMaaneden() ? (await hentUtkast(maaned)).utkast : null;

  // Summer og «mangler» følger tabellen på oversikten.
  const rad = formuetabell({ kontoer: kontoerForUtregning, avslutninger, tilOgMed: maaned, skattegrunnlag }).find(
    (r) => r.maaned === maaned,
  );
  const resultat = rad?.resultat ?? beregnMaaned({ maaned, kontoer: [], saldoer: [] });
  const rader = saldorader({
    maaned,
    kontoer: kontoerForUtregning,
    lagrede: avslutning?.saldoer ?? [],
    utkast,
    andelFor: new Map(resultat.kontoer.map((k) => [k.kontoId, k.andelAvFormue])),
    mangler: new Set(resultat.mangler),
  });
  const kontoFor = new Map(kontoer.map((k) => [k.id, k]));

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
        {rader.length === 0 ? (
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
                {rader.map((r) => {
                  const konto = kontoFor.get(r.kontoId);
                  return (
                    konto && (
                      <Saldorad key={r.kontoId} konto={konto} rad={r} ugyldig={ugyldige.has(saldofeltnavn(r.kontoId))} />
                    )
                  );
                })}
              </tbody>
            </Table>
            <Row between>
              <Muted>
                Tomt felt fjerner en ført saldo, og en utregnet saldo gjelder da. Gjeld føres som positivt beløp.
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
