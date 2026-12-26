import type { Naastatus } from "@/domain/naastatus";
import { Amount } from "@/ui/Amount";
import { Card } from "@/ui/Card";
import { Delta } from "@/ui/Delta";
import { formatMaaned } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { Table, Td, Tr } from "@/ui/Table";

type Props = {
  naastatus: Naastatus;
  /** Måneden til siste månedsavslutning, eller null om det ikke finnes noen. */
  sisteMaaned: string | null;
};

/** Nettoformue akkurat nå ved siden av siste månedsavslutning. */
export function Naastatuskort({ naastatus, sisteMaaned }: Props) {
  const { dato, nettoformue, endring } = naastatus;
  return (
    <Card
      title="Nåstatus"
      end={<Muted small>{dato ? `Oppdatert ${dato}` : "Ingen saldoer ført etter siste månedsavslutning"}</Muted>}
    >
      <Table>
        <tbody>
          <Tr>
            <Td>Nettoformue nå</Td>
            <Td num strong>
              <Amount value={nettoformue} />
            </Td>
            <Td num>{endring === null ? <Muted>–</Muted> : <Delta value={endring} />}</Td>
          </Tr>
          {sisteMaaned && endring !== null && (
            <Tr>
              <Td>Månedsavslutning {formatMaaned(sisteMaaned)}</Td>
              <Td num>
                <Amount value={nettoformue - endring} />
              </Td>
              <Td />
            </Tr>
          )}
        </tbody>
      </Table>
    </Card>
  );
}
