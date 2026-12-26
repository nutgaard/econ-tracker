import type { Konto } from "@/db/kontoer";
import type { LagretFondstransaksjon, Verdipapir } from "@/db/fond";
import { ActionButton } from "@/ui/ActionButton";
import { Amount } from "@/ui/Amount";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { formatDesimaltall } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { leggTilFondstransaksjonAction, slettFondstransaksjonAction } from "./actions";

type SkjemaProps = {
  fondskontoer: readonly Konto[];
  verdipapirer: readonly Verdipapir[];
  iDag: string;
  ugyldige: ReadonlySet<string>;
};

type FondstransaksjonSkjemaProps = SkjemaProps & { action: (formData: FormData) => Promise<void> };

/** Skjemaet for kjøp eller salg av fondsandeler. Brukes på fondssiden og i guiden. */
export function FondstransaksjonSkjema({ fondskontoer, verdipapirer, iDag, ugyldige, action }: FondstransaksjonSkjemaProps) {
  return (
    <form action={action}>
      <Row>
        <Field label="Konto" invalid={ugyldige.has("kontoId")}>
          <Select name="kontoId" options={fondskontoer.map((k) => ({ value: String(k.id), label: k.navn }))} />
        </Field>
        <Field label="Fond" invalid={ugyldige.has("verdipapirId")}>
          <Select name="verdipapirId" options={verdipapirer.map((v) => ({ value: String(v.id), label: v.navn }))} />
        </Field>
        <Field label="Dato" invalid={ugyldige.has("dato")}>
          <Input name="dato" type="date" defaultValue={iDag} required invalid={ugyldige.has("dato")} />
        </Field>
        <Field label="Antall fondsandeler" invalid={ugyldige.has("antall")}>
          <Input name="antall" placeholder="Negativt ved salg" amount required invalid={ugyldige.has("antall")} />
        </Field>
        <Field label="Andelskurs" invalid={ugyldige.has("andelskurs")}>
          <Input name="andelskurs" placeholder="Kurs" amount required invalid={ugyldige.has("andelskurs")} />
        </Field>
        <Button>Før</Button>
      </Row>
    </form>
  );
}

/** Kjøp eller salg av fondsandeler. Kan føres tilbake i tid. */
export function NyFondstransaksjon(props: SkjemaProps) {
  if (props.fondskontoer.length === 0 || props.verdipapirer.length === 0) {
    return (
      <Card title="Ny fondstransaksjon">
        <Muted>Registrer et verdipapir og gjør en konto til fondskonto først.</Muted>
      </Card>
    );
  }
  return (
    <Card title="Ny fondstransaksjon">
      <FondstransaksjonSkjema {...props} action={leggTilFondstransaksjonAction} />
    </Card>
  );
}

type ListeProps = {
  transaksjoner: readonly LagretFondstransaksjon[];
  kontonavn: ReadonlyMap<number, string>;
  fondsnavn: ReadonlyMap<number, string>;
};

export function Fondstransaksjoner({ transaksjoner, kontonavn, fondsnavn }: ListeProps) {
  return (
    <Card title="Fondstransaksjoner">
      {transaksjoner.length === 0 ? (
        <Muted>Ingen fondstransaksjoner ennå.</Muted>
      ) : (
        <Table>
          <thead>
            <Tr>
              <Th>Dato</Th>
              <Th>Konto</Th>
              <Th>Fond</Th>
              <Th num>Antall</Th>
              <Th num>Andelskurs</Th>
              <Th num>Sum</Th>
              <Th />
            </Tr>
          </thead>
          <tbody>
            {transaksjoner.map((t) => (
              <Tr key={t.id}>
                <Td>{t.dato}</Td>
                <Td>{kontonavn.get(t.kontoId)}</Td>
                <Td>{fondsnavn.get(t.verdipapirId)}</Td>
                <Td num>{formatDesimaltall(t.antall)}</Td>
                <Td num>{formatDesimaltall(t.andelskurs)}</Td>
                <Td num>
                  <Amount value={t.antall * t.andelskurs} />
                </Td>
                <Td num>
                  <ActionButton action={slettFondstransaksjonAction.bind(null, t.id)} variant="ghost">
                    Slett
                  </ActionButton>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
