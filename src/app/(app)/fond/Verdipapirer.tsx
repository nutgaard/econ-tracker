import type { Verdipapir } from "@/db/fond";
import { kursFor, type Kurs } from "@/domain/fond";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { formatDesimaltall } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { SourceBadge } from "@/ui/SourceBadge";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { lagreAndelskursAction, opprettVerdipapirAction } from "./actions";

type Props = {
  verdipapirer: readonly Verdipapir[];
  kurser: readonly Kurs[];
  iDag: string;
  ugyldigeKursfelt: ReadonlySet<string>;
};

function NyttVerdipapir() {
  return (
    <form action={opprettVerdipapirAction}>
      <Row>
        <Field label="Navn">
          <Input name="navn" placeholder="F.eks. Globalt indeksfond" required />
        </Field>
        <Field label="Euronext-ticker">
          <Input name="identifikator" placeholder="ISIN.SYMBOL-WOMF" required />
        </Field>
        <Button variant="ghost">Registrer</Button>
      </Row>
    </form>
  );
}

type KursskjemaProps = { verdipapirer: readonly Verdipapir[]; iDag: string; ugyldige: ReadonlySet<string> };

/** Andelskursen føres for hånd inntil den hentes automatisk. */
function NyAndelskurs({ verdipapirer, iDag, ugyldige }: KursskjemaProps) {
  return (
    <form action={lagreAndelskursAction}>
      <Row>
        <Field label="Fond" invalid={ugyldige.has("verdipapirId")}>
          <Select name="verdipapirId" options={verdipapirer.map((v) => ({ value: String(v.id), label: v.navn }))} />
        </Field>
        <Field label="Dato" invalid={ugyldige.has("dato")}>
          <Input name="dato" type="date" defaultValue={iDag} required invalid={ugyldige.has("dato")} />
        </Field>
        <Field label="Andelskurs" invalid={ugyldige.has("verdi")}>
          <Input name="verdi" placeholder="Kurs" amount required invalid={ugyldige.has("verdi")} />
        </Field>
        <Button>Før andelskurs</Button>
      </Row>
    </form>
  );
}

export function Verdipapirer({ verdipapirer, kurser, iDag, ugyldigeKursfelt }: Props) {
  return (
    <Card title="Verdipapirer">
      <Stack>
        {verdipapirer.length === 0 ? (
          <Muted>Ingen verdipapirer ennå.</Muted>
        ) : (
          <>
            <Table>
              <thead>
                <Tr>
                  <Th>Fond</Th>
                  <Th>Identifikator</Th>
                  <Th num>Siste andelskurs</Th>
                  <Th>Kilde</Th>
                </Tr>
              </thead>
              <tbody>
                {verdipapirer.map((v) => {
                  const kurs = kursFor(kurser, v.id, iDag);
                  return (
                    <Tr key={v.id}>
                      <Td strong>{v.navn}</Td>
                      <Td>{v.identifikator}</Td>
                      <Td num>
                        {kurs ? (
                          <>
                            {formatDesimaltall(kurs.verdi)}
                            <Muted small>{kurs.dato}</Muted>
                          </>
                        ) : (
                          <Muted>–</Muted>
                        )}
                      </Td>
                      <Td>{kurs ? <SourceBadge source={kurs.kilde} /> : <Muted>–</Muted>}</Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <NyAndelskurs verdipapirer={verdipapirer} iDag={iDag} ugyldige={ugyldigeKursfelt} />
          </>
        )}
        <NyttVerdipapir />
      </Stack>
    </Card>
  );
}
