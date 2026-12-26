"use client";

/**
 * PROTOTYPE (Q7 + Q8 i trend-grillingen): fire varianter av Utvikling-kortet med trend,
 * på oversiktssiden via ?variant=A|B|C|D. Kastes når en variant er valgt.
 */
import type { Formueserier } from "@/domain/formueserier";
import { Card } from "@/ui/Card";
import { Delta } from "@/ui/Delta";
import { formatEndring } from "@/ui/format";
import { Legend, LegendItem } from "@/ui/Legend";
import { LineChart } from "@/ui/LineChart";
import { Muted } from "@/ui/Muted";
import { PrototypeSwitcher, useVariant } from "@/ui/PrototypeSwitcher";
import { Swatch } from "@/ui/Swatch";
import { Table, Td, Th, Tr } from "@/ui/Table";

const SERIEFARGE: Record<string, string> = {
  nettoformue: "var(--series-1)",
  eiendeler: "var(--series-2)",
  gjeld: "var(--series-3)",
  skattemessig_formue: "var(--series-4)",
  bank_og_finans: "var(--series-5)",
};

const VARIANTER = [
  { key: "A", name: "Tegnforklaring + 12 mnd-linje" },
  { key: "B", name: "Tabell + 12 mnd-linje" },
  { key: "C", name: "Tabell + begge linjer" },
  { key: "D", name: "Tabell + hele perioden-linje" },
];

type Trend = { stigning: number; fra: number; til: number; y0: number; y1: number };

/** Minste kvadraters rett linje over indeksene fra..til, hull hoppes over. Under 3 punkter gir null. */
function trend(verdier: (number | null)[], fra: number): Trend | null {
  const pkt = verdier.flatMap((v, i) => (i >= fra && v !== null ? [{ x: i, y: v }] : []));
  if (pkt.length < 3) return null;
  const n = pkt.length;
  const mx = pkt.reduce((s, p) => s + p.x, 0) / n;
  const my = pkt.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pkt.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const sxy = pkt.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const b = sxy / sxx;
  const a = my - b * mx;
  const start = Math.max(fra, 0);
  const slutt = verdier.length - 1;
  return { stigning: b, fra: start, til: slutt, y0: a + b * start, y1: a + b * slutt };
}

type Props = { data: Formueserier };

export function UtviklingPrototype({ data: { maaneder, serier } }: Props) {
  const variant = useVariant(VARIANTER);
  const n = maaneder.length;
  const visHele = n > 12;
  const rader = serier.map((s) => ({
    ...s,
    farge: SERIEFARGE[s.nokkel] ?? "var(--text-secondary)",
    t12: trend(s.verdier, n - 12),
    hele: trend(s.verdier, 0),
  }));

  const linjer = rader.flatMap(({ nokkel, farge, t12, hele }) => {
    const l12 = t12 && { nokkel: `${nokkel}-12`, farge, ...t12, stipling: "5 4" };
    const lHele = hele && { nokkel: `${nokkel}-hele`, farge, ...hele, stipling: variant === "C" ? "1 4" : "5 4" };
    if (variant === "A" || variant === "B") return l12 ? [l12] : [];
    if (variant === "D") return lHele ? [lHele] : [];
    return [l12, visHele ? lHele : null].filter((l) => l !== null);
  });

  const tall = (t: Trend | null) => (t ? formatEndring(t.stigning) : "–");

  return (
    <>
      <Card title="Utvikling">
        {n === 0 ? (
          <Muted>Grafen fylles ut når den første månedsavslutningen er ført.</Muted>
        ) : (
          <>
            {variant === "A" && (
              <Legend>
                {rader.map(({ nokkel, navn, farge, t12, hele }) => (
                  <LegendItem key={nokkel} color={farge}>
                    {navn}{" "}
                    <Muted small>
                      12 mnd {tall(t12)}
                      {visHele && ` · hele ${tall(hele)}`} kr/mnd
                    </Muted>
                  </LegendItem>
                ))}
              </Legend>
            )}
            <LineChart
              maaneder={maaneder}
              serier={rader}
              label="Linjegraf over formuesutvikling"
              gapLabel="Ingen månedsavslutning"
              trender={linjer}
            />
            {variant !== "A" && (
              <Table>
                <thead>
                  <Tr>
                    <Th>Trend, kr/mnd</Th>
                    <Th num>Siste 12 mnd{variant === "C" && " (– –)"}</Th>
                    {visHele && <Th num>Hele perioden{variant === "C" && " (···)"}</Th>}
                  </Tr>
                </thead>
                <tbody>
                  {rader.map(({ nokkel, navn, farge, t12, hele }) => (
                    <Tr key={nokkel}>
                      <Td>
                        <Swatch color={farge} /> {navn}
                      </Td>
                      <Td num>{t12 ? <Delta value={t12.stigning} /> : <Muted>–</Muted>}</Td>
                      {visHele && <Td num>{hele ? <Delta value={hele.stigning} /> : <Muted>–</Muted>}</Td>}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
            <Muted small>
              Hull i linjene er måneder uten månedsavslutning. Stiplet linje er trenden
              {variant === "C" ? " (– – siste 12 mnd, ··· hele perioden)" : variant === "D" ? " for hele perioden" : " for siste 12 måneder"}.
            </Muted>
          </>
        )}
      </Card>
      <PrototypeSwitcher variants={VARIANTER} />
    </>
  );
}
