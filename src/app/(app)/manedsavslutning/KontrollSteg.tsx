import type { Stegposisjon } from "@/domain/guide";
import { overstyringsfeltnavn } from "@/domain/guide";
import type { SaldoForUtregning } from "@/domain/utregning";
import { Amount } from "@/ui/Amount";
import { formatBelopForFelt } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { SourceBadge } from "@/ui/SourceBadge";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { overstyrAction } from "./actions";
import { Stegknapper } from "./Stegknapper";

type Props = {
  /** Hentede og utregnede saldoer i måneden, også de som er overstyrt. */
  automatiske: readonly SaldoForUtregning[];
  /** Det utkastet regner ut, så du ser hva en overstyring erstatter. */
  utregnet: ReadonlyMap<number, number>;
  kontonavn: ReadonlyMap<number, string>;
  posisjon: Stegposisjon;
  ugyldige: ReadonlySet<string>;
};

/** Kontroll av hentede og utregnede verdier. En verdi i feltet overstyrer, og et tomt felt bruker utkastet. */
export function KontrollSteg({ automatiske, utregnet, kontonavn, posisjon, ugyldige }: Props) {
  return (
    <form action={overstyrAction.bind(null, posisjon.neste ?? "oppsummering")}>
      <Stack>
        {automatiske.length === 0 ? (
          <Muted>Ingen hentede eller utregnede saldoer denne måneden.</Muted>
        ) : (
          <Table>
            <thead>
              <Tr>
                <Th>Konto</Th>
                <Th>Kilde</Th>
                <Th num>Utkast</Th>
                <Th num>Overstyr</Th>
              </Tr>
            </thead>
            <tbody>
              {automatiske.map((s) => {
                const navn = overstyringsfeltnavn(s.kontoId);
                const fraUtkast = utregnet.get(s.kontoId);
                return (
                  <Tr key={s.kontoId}>
                    <Td>{kontonavn.get(s.kontoId)}</Td>
                    <Td>
                      <SourceBadge source={s.kilde} overridden={s.overstyrt} />
                    </Td>
                    <Td num>{fraUtkast === undefined ? <Muted>–</Muted> : <Amount value={fraUtkast} />}</Td>
                    <Td num>
                      <Input
                        name={navn}
                        label={`Overstyr ${kontonavn.get(s.kontoId) ?? "saldo"}`}
                        defaultValue={s.overstyrt ? formatBelopForFelt(s.belop) : ""}
                        placeholder={formatBelopForFelt(s.belop)}
                        amount
                        invalid={ugyldige.has(navn)}
                      />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <Muted small>Tøm feltet for å fjerne en overstyring, så gjelder utkastet igjen.</Muted>
        <Stegknapper posisjon={posisjon} />
      </Stack>
    </form>
  );
}
