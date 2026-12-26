import type { Formueserier } from "@/domain/formueserier";
import { Card } from "@/ui/Card";
import { Legend, LegendItem } from "@/ui/Legend";
import { LineChart } from "@/ui/LineChart";
import { Muted } from "@/ui/Muted";

/** Fargen følger seriens nøkkel, så den står fast når nye serier kommer til. */
const SERIEFARGE: Record<string, string> = {
  nettoformue: "var(--series-1)",
  eiendeler: "var(--series-2)",
  gjeld: "var(--series-3)",
  skattemessig_formue: "var(--series-4)",
  bank_og_finans: "var(--series-5)",
};

type Props = { data: Formueserier };

/** Linjegraf over formuesutviklingen, med hull der månedsavslutning mangler. */
export function Utvikling({ data: { maaneder, serier } }: Props) {
  const farget = serier.map((s) => ({ ...s, farge: SERIEFARGE[s.nokkel] ?? "var(--text-secondary)" }));
  return (
    <Card title="Utvikling">
      {maaneder.length === 0 ? (
        <Muted>Grafen fylles ut når den første månedsavslutningen er ført.</Muted>
      ) : (
        <>
          <Legend>
            {farget.map(({ nokkel, navn, farge }) => (
              <LegendItem key={nokkel} color={farge}>
                {navn}
              </LegendItem>
            ))}
          </Legend>
          <LineChart
            maaneder={maaneder}
            serier={farget}
            label="Linjegraf over formuesutvikling"
            gapLabel="Ingen månedsavslutning"
          />
          <Muted small>Hull i linjene er måneder uten månedsavslutning.</Muted>
        </>
      )}
    </Card>
  );
}
