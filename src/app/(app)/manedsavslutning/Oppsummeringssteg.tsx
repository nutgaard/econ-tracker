import type { Oppsummering, Stegposisjon } from "@/domain/guide";
import { Amount } from "@/ui/Amount";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { Delta } from "@/ui/Delta";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { SourceBadge } from "@/ui/SourceBadge";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { lagreManedsavslutningAction } from "./actions";

type Props = {
  oppsummering: Oppsummering;
  kontonavn: ReadonlyMap<number, string>;
  /** Hull som står igjen. */
  hull: number;
  /** Guiden er bare en bekreftelse: alt er hentet eller utregnet. */
  bekreftelse: boolean;
  harFondskontoer: boolean;
  posisjon: Stegposisjon;
};

/** Endringen fra forrige måned per konto og totalt, før du lagrer. */
export function Oppsummeringssteg({ oppsummering, kontonavn, hull, bekreftelse, harFondskontoer, posisjon }: Props) {
  return (
    <Stack>
      {bekreftelse ? (
        <Muted>Alt er hentet eller utregnet. Se over endringene og lagre.</Muted>
      ) : (
        hull > 0 && <Missing>{hull === 1 ? "1 hull står igjen" : `${hull} hull står igjen`}</Missing>
      )}
      <Table>
        <thead>
          <Tr>
            <Th>Konto</Th>
            <Th>Kilde</Th>
            <Th num>Forrige måned</Th>
            <Th num>Denne måneden</Th>
            <Th num>Endring</Th>
          </Tr>
        </thead>
        <tbody>
          {oppsummering.rader.map((r) => (
            <Tr key={r.kontoId}>
              <Td>{kontonavn.get(r.kontoId)}</Td>
              <Td>{r.saldo ? <SourceBadge source={r.saldo.kilde} overridden={r.saldo.overstyrt} /> : <Missing />}</Td>
              <Td num>{r.forrige === null ? <Muted>–</Muted> : <Amount value={r.forrige} />}</Td>
              <Td num>{r.denne === null ? <Muted>–</Muted> : <Amount value={r.denne} />}</Td>
              <Td num>{r.endring === null ? <Muted>–</Muted> : <Delta value={r.endring} />}</Td>
            </Tr>
          ))}
          <Tr sum>
            <Td>Nettoformue</Td>
            <Td />
            <Td num>
              <Amount value={oppsummering.total.forrige} />
            </Td>
            <Td num>
              <Amount value={oppsummering.total.denne} />
            </Td>
            <Td num>
              <Delta value={oppsummering.total.endring} />
            </Td>
          </Tr>
        </tbody>
      </Table>
      <form action={lagreManedsavslutningAction}>
        <Row between>
          <Row>
            {posisjon.forrige && !bekreftelse && (
              <ButtonLink href={`/manedsavslutning?steg=${posisjon.forrige}`} variant="ghost">
                Tilbake
              </ButtonLink>
            )}
            {bekreftelse && harFondskontoer && (
              <ButtonLink href="/manedsavslutning?steg=transaksjoner" variant="ghost">
                Nye fondstransaksjoner
              </ButtonLink>
            )}
            {bekreftelse && (
              <ButtonLink href="/manedsavslutning?steg=kontroll" variant="ghost">
                Overstyr en verdi
              </ButtonLink>
            )}
          </Row>
          <Button>Lagre månedsavslutningen</Button>
        </Row>
      </form>
    </Stack>
  );
}
