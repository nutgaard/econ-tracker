import { requireUser } from "@/auth/current-user";
import { hentKontoer, type Konto } from "@/db/kontoer";
import { erGjeld, KATEGORIER, KATEGORINAVN } from "@/domain/konto";
import { ActionButton } from "@/ui/ActionButton";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { SourceBadge } from "@/ui/SourceBadge";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";
import { avsluttKontoAction, gjenaapneKontoAction, oppdaterKontoegenskaperAction, opprettKontoAction } from "./actions";

const kategorivalg = KATEGORIER.map((k) => ({ value: k, label: KATEGORINAVN[k] }));

function NyKonto() {
  return (
    <Card title="Ny konto">
      <form action={opprettKontoAction}>
        <Row>
          <Field label="Navn">
            <Input name="navn" placeholder="F.eks. Sparekonto" required />
          </Field>
          <Field label="Kategori">
            <Select name="kategori" options={kategorivalg} />
          </Field>
          <Button>Opprett</Button>
        </Row>
      </form>
    </Card>
  );
}

type EgenskaperProps = { konto: Konto };

/** Pant i bolig for gjeld, eiendelstype for verdsettelsesrabatt for andre eiendeler. */
function Egenskaper({ konto }: EgenskaperProps) {
  if (konto.kategori === "bolig") return <TextLink href="/bolig">Kjøpesum og formuesverdi</TextLink>;
  return (
    <form action={oppdaterKontoegenskaperAction.bind(null, konto.id)}>
      <Row>
        {erGjeld(konto.kategori) ? (
          <Checkbox name="pantIBolig" label="Pant i bolig" defaultChecked={konto.pantIBolig} />
        ) : (
          <Input
            name="eiendelstype"
            label={`Eiendelstype for ${konto.navn}`}
            placeholder="Eiendelstype, f.eks. aksjefond"
            defaultValue={konto.eiendelstype ?? ""}
          />
        )}
        <Button variant="ghost">Lagre</Button>
      </Row>
    </form>
  );
}

type KontoradProps = { konto: Konto };

function Kontorad({ konto }: KontoradProps) {
  return (
    <Tr>
      <Td strong>{konto.navn}</Td>
      <Td>{KATEGORINAVN[konto.kategori]}</Td>
      <Td>
        <SourceBadge source={konto.kilde} />
      </Td>
      <Td>
        <Egenskaper konto={konto} />
      </Td>
      <Td>{konto.avsluttet ? <Muted>Avsluttet {konto.avsluttet}</Muted> : "Åpen"}</Td>
      <Td num>
        {konto.avsluttet ? (
          <ActionButton action={gjenaapneKontoAction.bind(null, konto.id)} variant="ghost">
            Gjenåpne
          </ActionButton>
        ) : (
          <ActionButton action={avsluttKontoAction.bind(null, konto.id)} variant="ghost">
            Avslutt
          </ActionButton>
        )}
      </Td>
    </Tr>
  );
}

export default async function KontoerPage() {
  await requireUser();
  const kontoer = await hentKontoer();

  return (
    <>
      <NyKonto />
      <Card title="Kontoer">
        {kontoer.length === 0 ? (
          <Muted>Ingen kontoer ennå.</Muted>
        ) : (
          <Table>
            <thead>
              <Tr>
                <Th>Konto</Th>
                <Th>Kategori</Th>
                <Th>Kilde</Th>
                <Th>Egenskaper</Th>
                <Th>Status</Th>
                <Th />
              </Tr>
            </thead>
            <tbody>
              {kontoer.map((k) => (
                <Kontorad key={k.id} konto={k} />
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
