import type { Konto } from "@/db/kontoer";
import type { LagretFondstransaksjon, Verdipapir } from "@/db/fond";
import type { Stegposisjon } from "@/domain/guide";
import { Amount } from "@/ui/Amount";
import { formatDesimaltall } from "@/ui/format";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { FondstransaksjonSkjema } from "../fond/Transaksjoner";
import { leggTilTransaksjonAction } from "./actions";
import { Stegknapper } from "./Stegknapper";

type Props = {
  /** Transaksjonene etter forrige månedsavslutning. */
  nye: readonly LagretFondstransaksjon[];
  /** Fondskontoer uten noen transaksjoner. */
  utenTransaksjoner: readonly number[];
  fondskontoer: readonly Konto[];
  verdipapirer: readonly Verdipapir[];
  sisteVirkedag: string;
  posisjon: Stegposisjon;
  ugyldige: ReadonlySet<string>;
};

/** Spør om kjøp og salg av fondsandeler siden forrige månedsavslutning. */
export function TransaksjonSteg({ nye, utenTransaksjoner, fondskontoer, verdipapirer, sisteVirkedag, posisjon, ugyldige }: Props) {
  const kontonavn = new Map(fondskontoer.map((k) => [k.id, k.navn]));
  const fondsnavn = new Map(verdipapirer.map((v) => [v.id, v.navn]));
  return (
    <Stack>
      <Muted>Har du kjøpt eller solgt fondsandeler siden forrige månedsavslutning? Før dem her, så regnes fondssaldoen ut på nytt.</Muted>
      {utenTransaksjoner.map((id) => (
        <Missing key={id}>{kontonavn.get(id) ?? "Fondskonto"} har ingen fondstransaksjoner</Missing>
      ))}
      {nye.length === 0 ? (
        <Muted small>Ingen nye fondstransaksjoner.</Muted>
      ) : (
        <Table>
          <thead>
            <Tr>
              <Th>Dato</Th>
              <Th>Konto</Th>
              <Th>Fond</Th>
              <Th num>Antall</Th>
              <Th num>Sum</Th>
            </Tr>
          </thead>
          <tbody>
            {nye.map((t) => (
              <Tr key={t.id}>
                <Td>{t.dato}</Td>
                <Td>{kontonavn.get(t.kontoId)}</Td>
                <Td>{fondsnavn.get(t.verdipapirId)}</Td>
                <Td num>{formatDesimaltall(t.antall)}</Td>
                <Td num>
                  <Amount value={t.antall * t.andelskurs} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {fondskontoer.length > 0 && verdipapirer.length > 0 ? (
        <FondstransaksjonSkjema
          fondskontoer={fondskontoer}
          verdipapirer={verdipapirer}
          iDag={sisteVirkedag}
          ugyldige={ugyldige}
          action={leggTilTransaksjonAction}
        />
      ) : (
        <Muted small>Registrer et verdipapir under Fond først.</Muted>
      )}
      <Stegknapper posisjon={posisjon} lenke />
    </Stack>
  );
}
