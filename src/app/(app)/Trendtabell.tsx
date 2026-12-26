import type { Serie } from "@/domain/formueserier";
import { Delta } from "@/ui/Delta";
import { LegendItem } from "@/ui/Legend";
import { Muted } from "@/ui/Muted";
import { Table, Td, Th, Tr } from "@/ui/Table";

type Rad = Pick<Serie, "nokkel" | "navn" | "godRetning" | "trend"> & { farge: string };

type Props = { serier: readonly Rad[] };

/** Trenden per serie i kr/mnd. Erstatter tegnforklaringen, så fargen og navnet står ett sted. */
export function Trendtabell({ serier }: Props) {
  return (
    <Table>
      <thead>
        <Tr>
          <Th>Trend, kr/mnd</Th>
          <Th num>Hele perioden</Th>
        </Tr>
      </thead>
      <tbody>
        {serier.map(({ nokkel, navn, farge, godRetning, trend }) => (
          <Tr key={nokkel}>
            <Td>
              <LegendItem color={farge}>{navn}</LegendItem>
            </Td>
            <Td num>
              {trend.helePerioden ? (
                <Delta value={trend.helePerioden.stigning} godRetning={godRetning} />
              ) : (
                <Muted>–</Muted>
              )}
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
