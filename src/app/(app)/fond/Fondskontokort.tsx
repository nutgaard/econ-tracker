import type { Fondskontostatus, Fondsstatus } from "@/domain/fond";
import { Amount } from "@/ui/Amount";
import { Card } from "@/ui/Card";
import { Delta } from "@/ui/Delta";
import { formatDesimaltall, formatKroner } from "@/ui/format";
import { Fund, FundMeta, StackedBar } from "@/ui/FundBar";
import { fondsstolper } from "@/ui/fondsstolper";
import { Legend, LegendItem } from "@/ui/Legend";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Table, Td, Th, Tr } from "@/ui/Table";

type Props = { navn: string; status: Fondskontostatus; fondsnavn: ReadonlyMap<number, string> };

type VerdiProps = { verdi: number | null };

function Naaverdi({ verdi }: VerdiProps) {
  return verdi === null ? <Missing>Mangler andelskurs</Missing> : <Amount value={verdi} />;
}

type AvkastningProps = { fond: Pick<Fondsstatus, "avkastning" | "avkastningsprosent"> };

function Avkastning({ fond }: AvkastningProps) {
  return fond.avkastning === null ? <Muted>–</Muted> : <Delta value={fond.avkastning} percent={fond.avkastningsprosent} />;
}

function stolpeetikett(navn: string, fond: Fondsstatus): string {
  const avkastning = fond.avkastning === null ? "avkastning ukjent" : `avkastning ${formatKroner(fond.avkastning)}`;
  return `${navn}: nettoinnskudd ${formatKroner(fond.nettoinnskudd)}, ${avkastning}`;
}

/** Nettoinnskudd mot avkastning per fond og totalt for én fondskonto. */
export function Fondskontokort({ navn, status, fondsnavn }: Props) {
  const stolper = fondsstolper(status.fond);
  const navnFor = (id: number) => fondsnavn.get(id) ?? "Ukjent fond";
  return (
    <Card
      title={navn}
      end={
        status.total.avkastning !== null && (
          <Delta value={status.total.avkastning} percent={status.total.avkastningsprosent} />
        )
      }
    >
      {status.fond.length === 0 ? (
        <Muted>Ingen fondstransaksjoner på kontoen ennå.</Muted>
      ) : (
        <>
          <Legend>
            <LegendItem color="var(--series-1)">Nettoinnskudd</LegendItem>
            <LegendItem color="var(--series-3)">Avkastning</LegendItem>
          </Legend>
          {status.fond.map((f, i) => (
            <Fund key={f.verdipapirId} name={navnFor(f.verdipapirId)} value={<Naaverdi verdi={f.naaverdi} />}>
              <StackedBar stolpe={stolper[i]} label={stolpeetikett(navnFor(f.verdipapirId), f)} />
              <FundMeta>
                <span>Innskudd {formatKroner(f.nettoinnskudd)}</span>
                <Avkastning fond={f} />
              </FundMeta>
            </Fund>
          ))}
          <Table>
            <thead>
              <Tr>
                <Th>Fond</Th>
                <Th num>Beholdning</Th>
                <Th num>Andelskurs</Th>
                <Th num>Nettoinnskudd</Th>
                <Th num>Nåverdi</Th>
                <Th num>Avkastning</Th>
              </Tr>
            </thead>
            <tbody>
              {status.fond.map((f) => (
                <Tr key={f.verdipapirId}>
                  <Td strong>{navnFor(f.verdipapirId)}</Td>
                  <Td num>{formatDesimaltall(f.beholdning)}</Td>
                  <Td num>
                    {f.kurs ? (
                      <>
                        {formatDesimaltall(f.kurs.verdi)}
                        <Muted small>{f.kurs.dato}</Muted>
                      </>
                    ) : (
                      <Muted>–</Muted>
                    )}
                  </Td>
                  <Td num>
                    <Amount value={f.nettoinnskudd} />
                  </Td>
                  <Td num>
                    <Naaverdi verdi={f.naaverdi} />
                  </Td>
                  <Td num>
                    <Avkastning fond={f} />
                  </Td>
                </Tr>
              ))}
              <Tr sum>
                <Td>Totalt</Td>
                <Td />
                <Td />
                <Td num>
                  <Amount value={status.total.nettoinnskudd} />
                </Td>
                <Td num>
                  <Naaverdi verdi={status.total.naaverdi} />
                </Td>
                <Td num>
                  <Avkastning fond={status.total} />
                </Td>
              </Tr>
            </tbody>
          </Table>
        </>
      )}
    </Card>
  );
}
