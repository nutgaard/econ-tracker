import { requireUser } from "@/auth/current-user";
import { hentFormuegrunnlag } from "@/db/formue";
import { hentNaastatussaldoer } from "@/db/naastatus";
import { hentUtkast } from "@/db/utkast";
import { formuetabell, type Tabellrad } from "@/domain/formuetabell";
import { formueserier } from "@/domain/formueserier";
import { erGjeld, KATEGORIER, KATEGORINAVN } from "@/domain/konto";
import { forrigeMaaned } from "@/domain/maaned";
import { naastatus } from "@/domain/naastatus";
import { denneMaaneden, iDag } from "@/lib/tid";
import { Amount } from "@/ui/Amount";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { Callout } from "@/ui/Callout";
import { Card } from "@/ui/Card";
import { formatMaaned } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Percent } from "@/ui/Percent";
import { Row } from "@/ui/Row";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";
import { Naastatuskort } from "./Naastatuskort";
import { Utvikling } from "./Utvikling";

const KOLONNER = KATEGORIER.length + 5;

type MaanedsradProps = { rad: Tabellrad };

function Maanedsrad({ rad: { maaned, resultat } }: MaanedsradProps) {
  const lenke = <TextLink href={`/maned/${maaned}`}>{formatMaaned(maaned)}</TextLink>;
  if (!resultat) {
    return (
      <Tr>
        <Td>{lenke}</Td>
        <Td num>
          <Missing>Ingen månedsavslutning</Missing>
        </Td>
        {Array.from({ length: KOLONNER - 1 }, (_, i) => (
          <Td key={i} num>
            <Muted>–</Muted>
          </Td>
        ))}
      </Tr>
    );
  }
  return (
    <Tr>
      <Td>
        {lenke}
        {resultat.mangler.length > 0 && <Muted small>{resultat.mangler.length} mangler</Muted>}
      </Td>
      {KATEGORIER.map((k) => (
        <Td key={k} num>
          <Amount value={erGjeld(k) ? -resultat.sumPerKategori[k] : resultat.sumPerKategori[k]} />
        </Td>
      ))}
      <Td num>
        <Amount value={resultat.sumEiendeler} />
      </Td>
      <Td num>
        <Amount value={-resultat.sumGjeld} />
      </Td>
      <Td num strong>
        <Amount value={resultat.nettoformue} />
      </Td>
      <Td num>
        {resultat.skattemessigFormue === null ? <Muted>–</Muted> : <Amount value={resultat.skattemessigFormue} />}
      </Td>
      <Td num>{resultat.belaaningsgrad === null ? <Muted>–</Muted> : <Percent value={resultat.belaaningsgrad} />}</Td>
    </Tr>
  );
}

export default async function OversiktPage() {
  await requireUser();
  const forrige = forrigeMaaned(denneMaaneden());
  const [{ kontoer, kontoerForUtregning, avslutninger, skattegrunnlag }, { hull }, naastatussaldoer] = await Promise.all([
    hentFormuegrunnlag(),
    hentUtkast(forrige),
    hentNaastatussaldoer(),
  ]);
  const manglerSaldo = new Set(hull.map((h) => h.kontoId)).size;
  const sisteAvslutning = avslutninger.at(-1) ?? null;
  const naa = naastatus({ kontoer, avslutning: sisteAvslutning, saldoer: naastatussaldoer, iDag: iDag() });
  const rader = formuetabell({
    kontoer: kontoerForUtregning,
    avslutninger,
    tilOgMed: forrige,
    skattegrunnlag,
  }).reverse();
  // Grafen går fra første til siste månedsavslutning, uten tomme måneder etter den siste.
  const serier = formueserier(formuetabell({ kontoer: kontoerForUtregning, avslutninger, skattegrunnlag }));

  return (
    <>
      {hull.length > 0 && (
        <Callout
          action={<ButtonLink href="/manedsavslutning">{hull.length === 1 ? "Fyll inn 1 hull" : `Fyll inn ${hull.length} hull`}</ButtonLink>}
        >
          <strong>Månedsavslutningen for {formatMaaned(forrige)} er klar som utkast.</strong>{" "}
          {manglerSaldo === 1 ? "1 saldo mangler." : `${manglerSaldo} saldoer mangler.`}
        </Callout>
      )}
      <Row between>
        <ButtonLink href="/manedsavslutning" variant={hull.length > 0 ? "ghost" : "primary"}>
          Månedsavslutning for {formatMaaned(forrige)}
        </ButtonLink>
        <form action="/maned">
          <Row>
            <Input name="maaned" type="month" label="Måned" defaultValue={forrige} />
            <Button variant="ghost">Åpne måned</Button>
          </Row>
        </form>
      </Row>
      {naa && <Naastatuskort naastatus={naa} kontoer={kontoer} sisteMaaned={sisteAvslutning?.maaned ?? null} />}
      <Utvikling data={serier} />
      <Card title="Formue per måned">
        {rader.length === 0 ? (
          <Muted>
            Ingen månedsavslutninger ennå. Opprett kontoer under <TextLink href="/kontoer">Kontoer</TextLink> og før
            saldoene for en måned.
          </Muted>
        ) : (
          <Table>
            <thead>
              <Tr>
                <Th>Måned</Th>
                {KATEGORIER.map((k) => (
                  <Th key={k} num>
                    {KATEGORINAVN[k]}
                  </Th>
                ))}
                <Th num>Sum eiendeler</Th>
                <Th num>Sum gjeld</Th>
                <Th num>Nettoformue</Th>
                <Th num>Skattemessig formue</Th>
                <Th num>Belåningsgrad</Th>
              </Tr>
            </thead>
            <tbody>
              {rader.map((rad) => (
                <Maanedsrad key={rad.maaned} rad={rad} />
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
