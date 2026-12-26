import type { Konto } from "@/db/kontoer";
import type { Kryptostatus } from "@/domain/krypto";
import { Amount } from "@/ui/Amount";
import { Card } from "@/ui/Card";
import { formatDesimaltall } from "@/ui/format";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { SourceBadge } from "@/ui/SourceBadge";
import { Table, Td, Th, Tr } from "@/ui/Table";

const KILDETEKST = { coinbase: "Coinbase", manuell: "Manuell" } as const;

type Props = { kontoer: readonly { konto: Konto; status: Kryptostatus }[] };

/** Beholdning, BTC/NOK og utregnet verdi per kryptokonto. */
export function Kryptokontoer({ kontoer }: Props) {
  return (
    <Card title="Kryptokontoer">
      {kontoer.length === 0 ? (
        <Muted>Ingen kryptokontoer ennå.</Muted>
      ) : (
        <Table>
          <thead>
            <Tr>
              <Th>Konto</Th>
              <Th>Beholdning fra</Th>
              <Th num>BTC</Th>
              <Th>Kilde</Th>
              <Th num>Verdi</Th>
            </Tr>
          </thead>
          <tbody>
            {kontoer.map(({ konto, status }) => (
              <Tr key={konto.id}>
                <Td strong>{konto.navn}</Td>
                <Td>{konto.kryptokilde && KILDETEKST[konto.kryptokilde]}</Td>
                <Td num>
                  {status.beholdning ? (
                    <>
                      {formatDesimaltall(status.beholdning.antall)}
                      <Muted small>{status.beholdning.dato}</Muted>
                    </>
                  ) : (
                    <Missing>Mangler beholdning</Missing>
                  )}
                </Td>
                <Td>{status.beholdning ? <SourceBadge source={status.beholdning.kilde} /> : <Muted>–</Muted>}</Td>
                <Td num>
                  {status.verdi !== null ? (
                    <Amount value={status.verdi} />
                  ) : status.beholdning ? (
                    <Missing>Mangler kurs</Missing>
                  ) : (
                    <Muted>–</Muted>
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
