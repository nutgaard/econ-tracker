import { erGjeld, type Kategori } from "@/domain/konto";
import type { Naastatus } from "@/domain/naastatus";
import { Amount } from "@/ui/Amount";
import { Card } from "@/ui/Card";
import { Delta } from "@/ui/Delta";
import { formatMaaned } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { SourceBadge } from "@/ui/SourceBadge";
import { Table, Td, Tr } from "@/ui/Table";

type Props = {
  naastatus: Naastatus;
  kontoer: readonly { id: number; navn: string; kategori: Kategori }[];
  /** Måneden til siste månedsavslutning, eller null om det ikke finnes noen. */
  sisteMaaned: string | null;
};

/** Nettoformue akkurat nå ved siden av siste månedsavslutning, og saldoene som er hentet fra banken. */
export function Naastatuskort({ naastatus, kontoer, sisteMaaned }: Props) {
  const { dato, nettoformue, endring } = naastatus;
  const hentede = naastatus.saldoer.flatMap((s) => {
    const konto = kontoer.find((k) => k.id === s.kontoId);
    return s.kilde === "hentet" && konto ? [{ konto, belop: s.belop }] : [];
  });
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
          {hentede.map(({ konto, belop }) => (
            <Tr key={konto.id}>
              <Td>
                {konto.navn} <SourceBadge source="hentet" />
              </Td>
              <Td num>
                <Amount value={erGjeld(konto.kategori) ? -belop : belop} />
              </Td>
              <Td />
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
