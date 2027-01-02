import type { Transaksjonsrad } from "@/db/bank";
import type { Maaned } from "@/domain/maaned";
import { Amount } from "@/ui/Amount";
import { Card } from "@/ui/Card";
import { formatMaaned } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";

type Props = { transaksjoner: readonly Transaksjonsrad[]; maaned: Maaned };

/** De bokførte transaksjonene i måneden, nyeste først. */
export function Transaksjonsliste({ transaksjoner, maaned }: Props) {
  return (
    <Card
      title="Transaksjoner"
      end={<Muted>{transaksjoner.length === 1 ? "1 transaksjon" : `${transaksjoner.length} transaksjoner`}</Muted>}
    >
      {transaksjoner.length === 0 ? (
        <Muted>
          Ingen bokførte transaksjoner i {formatMaaned(maaned)}. Transaksjonene hentes fra banken hver natt; koble til
          under <TextLink href="/bank">Banken</TextLink>.
        </Muted>
      ) : (
        <Table>
          <thead>
            <Tr>
              <Th>Dato</Th>
              <Th>Motpart</Th>
              <Th>Tekst</Th>
              <Th num>Beløp</Th>
              <Th>Konto</Th>
            </Tr>
          </thead>
          <tbody>
            {transaksjoner.map((t) => (
              <Tr key={t.nokkel}>
                <Td>{t.dato}</Td>
                <Td>{t.motpart ?? <Muted>–</Muted>}</Td>
                <Td>
                  <Muted>{t.tekst}</Muted>
                </Td>
                <Td num>
                  <Amount value={t.belop} ore />
                  {t.valuta !== "NOK" && <Muted> {t.valuta}</Muted>}
                </Td>
                <Td>{t.konto}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
