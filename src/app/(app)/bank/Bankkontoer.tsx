import type { LagretBankkonto } from "@/db/bank";
import type { Konto } from "@/db/kontoer";
import { knyttevalg } from "@/domain/bank";
import { KATEGORINAVN } from "@/domain/konto";
import { ActionButton } from "@/ui/ActionButton";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { Warning } from "@/ui/Warning";
import { knyttBankkontoAction, kobleFraBankkontoAction, opprettKontoFraBankkontoAction } from "./actions";

type KnyttProps = { bankkonto: LagretBankkonto; kontoer: readonly Konto[] };

/** Knytt til en eksisterende manuell konto med samme kategori, eller opprett en ny. */
function Knytt({ bankkonto, kontoer }: KnyttProps) {
  const valg = knyttevalg(bankkonto, kontoer);
  return (
    <Row>
      {valg.length > 0 && (
        <form action={knyttBankkontoAction.bind(null, bankkonto.nokkel)}>
          <Row>
            <Select name="kontoId" options={valg.map((k) => ({ value: String(k.id), label: k.navn }))} />
            <Button variant="ghost">Knytt</Button>
          </Row>
        </form>
      )}
      <ActionButton action={opprettKontoFraBankkontoAction.bind(null, bankkonto.nokkel)} variant="ghost">
        Opprett konto
      </ActionButton>
    </Row>
  );
}

type RadProps = KnyttProps & { melding: string | null };

function Bankkontorad({ bankkonto, kontoer, melding }: RadProps) {
  const knyttet = kontoer.find((k) => k.id === bankkonto.kontoId);
  const kategori = bankkonto.kredittkort ? "gjeld" : "bankinnskudd";
  return (
    <Tr>
      <Td strong>
        {bankkonto.navn}
        <Muted small>{bankkonto.kredittkort ? "Kredittkort" : "Konto"} · {KATEGORINAVN[kategori]}</Muted>
      </Td>
      <Td>
        {knyttet ? knyttet.navn : <Knytt bankkonto={bankkonto} kontoer={kontoer} />}
        {knyttet && melding && <Muted small>{melding}</Muted>}
      </Td>
      <Td num>
        {knyttet && (
          <ActionButton action={kobleFraBankkontoAction.bind(null, bankkonto.nokkel)} variant="ghost">
            Koble fra
          </ActionButton>
        )}
      </Td>
    </Tr>
  );
}

type Props = {
  bankkontoer: readonly LagretBankkonto[];
  kontoer: readonly Konto[];
  /** Feilmeldingen fra siste henting per konto i appen. */
  meldinger: ReadonlyMap<number, string>;
};

/** Kontoene banken oppga, og hvilken konto i appen hver er knyttet til. */
export function Bankkontoer({ bankkontoer, kontoer, meldinger }: Props) {
  return (
    <Card title="Kontoer i banken">
      {bankkontoer.length === 0 ? (
        <Muted>Kontoene i banken vises her når banken er koblet til.</Muted>
      ) : (
        <>
          {meldinger.size > 0 && <Warning>Siste henting fra banken feilet for noen kontoer. Se grunnen under kontoen.</Warning>}
          <Table>
            <thead>
              <Tr>
                <Th>I banken</Th>
                <Th>Konto i appen</Th>
                <Th />
              </Tr>
            </thead>
            <tbody>
              {bankkontoer.map((b) => (
                <Bankkontorad
                  key={b.nokkel}
                  bankkonto={b}
                  kontoer={kontoer}
                  melding={b.kontoId === null ? null : (meldinger.get(b.kontoId) ?? null)}
                />
              ))}
            </tbody>
          </Table>
          <Muted small>
            En knyttet konto får kilden Hentet, og kredittkortet blir gjeld. Koble fra gjør kontoen manuell igjen.
          </Muted>
        </>
      )}
    </Card>
  );
}
