import type { Serie } from "@/domain/formueserier";
import type { GodRetning, Trend } from "@/domain/trend";
import { Delta } from "@/ui/Delta";
import { LegendItem } from "@/ui/Legend";
import { Muted } from "@/ui/Muted";
import { Table, Td, Th, Tr } from "@/ui/Table";

type Rad = Pick<Serie, "nokkel" | "navn" | "godRetning" | "trend"> & { farge: string };

type Props = {
  serier: readonly Rad[];
  /** Av når siste 12 måneder er lik hele perioden. */
  visSiste12: boolean;
};

/** Trenden per serie i kr/mnd. Erstatter tegnforklaringen, så fargen og navnet står ett sted. */
export function Trendtabell({ serier, visSiste12 }: Props) {
  return (
    <Table>
      <thead>
        <Tr>
          <Th>Serie</Th>
          <Th num>Hele perioden, kr/mnd</Th>
          {visSiste12 && <Th num>Siste 12 mnd, kr/mnd</Th>}
        </Tr>
      </thead>
      <tbody>
        {serier.map(({ nokkel, navn, farge, godRetning, trend }) => (
          <Tr key={nokkel}>
            <Td>
              <LegendItem color={farge}>{navn}</LegendItem>
            </Td>
            <Trendcelle trend={trend.helePerioden} godRetning={godRetning} />
            {visSiste12 && <Trendcelle trend={trend.siste12} godRetning={godRetning} />}
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}

type TrendcelleProps = { trend: Trend | null; godRetning: GodRetning };

/** Stigningen med farge etter god retning, eller «–» når serien har for få punkter. */
function Trendcelle({ trend, godRetning }: TrendcelleProps) {
  return (
    <Td num>{trend ? <Delta value={trend.stigning} godRetning={godRetning} /> : <Muted>–</Muted>}</Td>
  );
}
