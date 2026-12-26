import { erGjeld, KATEGORIER, KATEGORINAVN } from "@/domain/konto";
import type { Maanedsresultat } from "@/domain/utregning";
import { Amount } from "@/ui/Amount";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { Percent } from "@/ui/Percent";
import { Table, Td, Tr } from "@/ui/Table";

type Props = { resultat: Maanedsresultat };

/** Summer per kategori, nettoformue, skattemessig formue og belåningsgrad for måneden. */
export function Summer({ resultat }: Props) {
  return (
    <Table>
      <tbody>
        {KATEGORIER.map((k) => (
          <Tr key={k}>
            <Td>{KATEGORINAVN[k]}</Td>
            <Td num>
              <Amount value={erGjeld(k) ? -resultat.sumPerKategori[k] : resultat.sumPerKategori[k]} />
            </Td>
          </Tr>
        ))}
        <Tr sum>
          <Td>Sum eiendeler</Td>
          <Td num>
            <Amount value={resultat.sumEiendeler} />
          </Td>
        </Tr>
        <Tr>
          <Td>Sum gjeld</Td>
          <Td num>
            <Amount value={-resultat.sumGjeld} />
          </Td>
        </Tr>
        <Tr sum>
          <Td>Nettoformue</Td>
          <Td num>
            <Amount value={resultat.nettoformue} />
          </Td>
        </Tr>
        <Tr>
          <Td>Skattemessig formue</Td>
          <Td num>
            {resultat.skattemessigFormue === null ? (
              <Missing>Mangler formuesverdi for bolig</Missing>
            ) : (
              <Amount value={resultat.skattemessigFormue} />
            )}
          </Td>
        </Tr>
        <Tr>
          <Td>Belåningsgrad</Td>
          <Td num>{resultat.belaaningsgrad === null ? <Muted>–</Muted> : <Percent value={resultat.belaaningsgrad} />}</Td>
        </Tr>
      </tbody>
    </Table>
  );
}
