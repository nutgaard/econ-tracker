import { requireUser } from "@/auth/current-user";
import { hentBoligprisindekser, hentBoliger } from "@/db/bolig";
import { hentKontoer, type Konto } from "@/db/kontoer";
import { hentSkattegrunnlag } from "@/db/skatt";
import { markedsverdi, type Bolig, type Indeksverdi } from "@/domain/bolig";
import { KILDEVALGNAVN } from "@/domain/kontotype";
import type { Formuesverdi } from "@/domain/skatt";
import { forrigeMaaned } from "@/domain/maaned";
import { denneMaaneden } from "@/lib/tid";
import { ActionButton } from "@/ui/ActionButton";
import { Amount } from "@/ui/Amount";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { formatBelopForFelt, formatMaaned } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { SourceBadge } from "@/ui/SourceBadge";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";
import { Warning } from "@/ui/Warning";
import {
  fjernBoligprisindeksAction,
  fjernFormuesverdiAction,
  lagreBoligAction,
  lagreBoligprisindeksAction,
  lagreFormuesverdiAction,
} from "./actions";

type KjopProps = { konto: Konto; bolig: Bolig | undefined };

function Kjop({ konto, bolig }: KjopProps) {
  return (
    <form action={lagreBoligAction.bind(null, konto.id)}>
      <Row>
        <Field label="Kjøpesum inkl. fellesgjeld">
          <Input name="kjopesum" defaultValue={bolig ? formatBelopForFelt(bolig.kjopesum) : ""} amount required />
        </Field>
        <Field label="Boligprisindeks ved kjøp">
          <Input
            name="indeksVedKjop"
            defaultValue={bolig ? formatBelopForFelt(bolig.indeksVedKjop) : ""}
            amount
            required
          />
        </Field>
        <Button>Lagre</Button>
      </Row>
    </form>
  );
}

type MarkedsverdiProps = { konto: Konto; bolig: Bolig | undefined; indeks: Indeksverdi | undefined };

function Markedsverdi({ konto, bolig, indeks }: MarkedsverdiProps) {
  if (konto.kontotype !== "bolig") {
    return (
      <Muted>
        Saldoen føres manuelt. Velg kilden «{KILDEVALGNAVN.bolig}» under <TextLink href="/kontoer">Kontoer</TextLink>{" "}
        for å regne den ut fra kjøpesummen.
      </Muted>
    );
  }
  if (!bolig) return <Muted>Før kjøpesum og indeks ved kjøp, så regnes markedsverdien ut hver måned.</Muted>;
  if (!indeks) return <Muted>Ingen boligprisindeks ført ennå.</Muted>;
  return (
    <Row>
      <SourceBadge source="utregnet" />
      <span>
        Markedsverdi {formatMaaned(indeks.maaned)}: <Amount value={markedsverdi(bolig, indeks.verdi)} />
      </span>
    </Row>
  );
}

type FormuesverdierProps = { konto: Konto; formuesverdier: readonly Formuesverdi[] };

function Formuesverdier({ konto, formuesverdier }: FormuesverdierProps) {
  return (
    <Stack>
      {formuesverdier.length > 0 && (
        <Table>
          <thead>
            <Tr>
              <Th>Inntektsår</Th>
              <Th num>Formuesverdi</Th>
              <Th />
            </Tr>
          </thead>
          <tbody>
            {formuesverdier.map((f) => (
              <Tr key={f.aar}>
                <Td>{f.aar}</Td>
                <Td num>
                  <Amount value={f.verdi} />
                </Td>
                <Td num>
                  <ActionButton action={fjernFormuesverdiAction.bind(null, konto.id, f.aar)} variant="ghost">
                    Fjern
                  </ActionButton>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      <form action={lagreFormuesverdiAction.bind(null, konto.id)}>
        <Row>
          <Field label="Inntektsår">
            <Input name="aar" placeholder="ÅÅÅÅ" amount required />
          </Field>
          <Field label="Formuesverdi fra skattemeldingen">
            <Input name="verdi" amount required />
          </Field>
          <Button variant="ghost">Før formuesverdi</Button>
        </Row>
      </form>
    </Stack>
  );
}

type BoligindeksProps = { indekser: readonly Indeksverdi[] };

function Boligprisindeks({ indekser }: BoligindeksProps) {
  return (
    <Card title="Boligprisindeks">
      <Stack>
        <form action={lagreBoligprisindeksAction}>
          <Row>
            <Input name="maaned" type="month" label="Måned" defaultValue={forrigeMaaned(denneMaaneden())} required />
            <Input name="verdi" label="Indeks" placeholder="Indeks" amount required />
            <Button>Før indeks</Button>
          </Row>
        </form>
        {indekser.length === 0 ? (
          <Muted>Ingen indeks ført ennå. Boligen får saldo i måneder som har indeks.</Muted>
        ) : (
          <Table>
            <thead>
              <Tr>
                <Th>Måned</Th>
                <Th num>Indeks</Th>
                <Th />
              </Tr>
            </thead>
            <tbody>
              {[...indekser].reverse().map((i) => (
                <Tr key={i.maaned}>
                  <Td>{formatMaaned(i.maaned)}</Td>
                  <Td num>{formatBelopForFelt(i.verdi)}</Td>
                  <Td num>
                    <ActionButton action={fjernBoligprisindeksAction.bind(null, i.maaned)} variant="ghost">
                      Fjern
                    </ActionButton>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Stack>
    </Card>
  );
}

export default async function BoligPage({ searchParams }: PageProps<"/bolig">) {
  await requireUser();
  const { ugyldig } = await searchParams;
  const [kontoer, boliger, indekser, skattegrunnlag] = await Promise.all([
    hentKontoer(),
    hentBoliger(),
    hentBoligprisindekser(),
    hentSkattegrunnlag(),
  ]);
  const boligkontoer = kontoer.filter((k) => k.kategori === "bolig" && !k.avsluttet);
  const sisteIndeks = indekser.at(-1);

  return (
    <>
      {ugyldig && <Warning>Noen tall kunne ikke leses. Ingenting er lagret.</Warning>}
      {boligkontoer.length === 0 && (
        <Card title="Bolig">
          <Muted>
            Opprett en konto med kategori Bolig under <TextLink href="/kontoer">Kontoer</TextLink>.
          </Muted>
        </Card>
      )}
      {boligkontoer.map((k) => {
        const bolig = boliger.find((b) => b.kontoId === k.id);
        return (
          <Card key={k.id} title={k.navn}>
            <Stack>
              <Kjop konto={k} bolig={bolig} />
              <Markedsverdi konto={k} bolig={bolig} indeks={sisteIndeks} />
              <Formuesverdier
                konto={k}
                formuesverdier={skattegrunnlag.formuesverdier.filter((f) => f.kontoId === k.id)}
              />
            </Stack>
          </Card>
        );
      })}
      <Boligprisindeks indekser={indekser} />
    </>
  );
}
