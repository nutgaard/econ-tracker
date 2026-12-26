"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import type { Trend } from "@/domain/trend";
import { ChartTooltip, TooltipRow } from "./ChartTooltip";
import { formatKroner, formatMaaned } from "./format";
import { linjegraf, naermesteMaaned, type Linjegraf } from "./linjegraf";
import styles from "./LineChart.module.css";

export type ChartSerie = {
  nokkel: string;
  navn: string;
  /** CSS-farge, helst et palett-token som `var(--series-1)`. */
  farge: string;
  /** Én verdi per måned. Null er et hull og brytes i linja. */
  verdier: (number | null)[];
  /** Trenden for hele perioden, tegnet stiplet. Null eller utelatt gir ingen trendlinje. */
  trend?: Trend | null;
};

type Props = {
  /** Måneder på formen «ÅÅÅÅ-MM», i stigende rekkefølge. */
  maaneder: string[];
  serier: ChartSerie[];
  label: string;
  /** Tekst i tooltipen for en måned uten verdier. */
  gapLabel: string;
};

type Peker = { indeks: number; klientX: number; klientY: number };

function useBredde() {
  const ref = useRef<HTMLDivElement>(null);
  const [bredde, setBredde] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBredde(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, bredde] as const;
}

type HoverProps = { geometri: Linjegraf; serier: ChartSerie[]; indeks: number };

function Hover({ geometri: { xFor, yFor, plott }, serier, indeks }: HoverProps) {
  const x = xFor(indeks);
  return (
    <g pointerEvents="none">
      <line className={styles.crosshair} x1={x} x2={x} y1={plott.topp} y2={plott.bunn} />
      {serier.map(({ nokkel, farge, verdier }) => {
        const verdi = verdier[indeks];
        return verdi === null ? null : (
          <circle key={nokkel} className={styles.dot} cx={x} cy={yFor(verdi)} r={4.5} fill={farge} />
        );
      })}
    </g>
  );
}

/** Linjegraf over måneder i SVG. Hull i dataene vises som brudd i linjene. */
export function LineChart({ maaneder, serier, label, gapLabel }: Props) {
  const [ref, bredde] = useBredde();
  const [peker, setPeker] = useState<Peker | null>(null);
  const geometri = bredde ? linjegraf({ maaneder, serier, bredde }) : null;
  const klipp = useId();

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    if (!geometri) return;
    const svg = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    const indeks = svg ? naermesteMaaned(geometri, event.clientX - svg.left) : null;
    setPeker(indeks === null ? null : { indeks, klientX: event.clientX, klientY: event.clientY });
  }

  const hullIPeker = peker !== null && serier.every((s) => s.verdier[peker.indeks] === null);

  return (
    <div ref={ref} className={styles.chart}>
      {geometri && (
        <svg width={geometri.bredde} height={geometri.hoyde} role="img" aria-label={label}>
          {geometri.rutenett.map(({ y, etikett }) => (
            <g key={etikett}>
              <line className={styles.grid} x1={geometri.plott.venstre} x2={geometri.plott.hoyre} y1={y} y2={y} />
              <text className={styles.axis} x={geometri.plott.venstre - 8} y={y + 4} textAnchor="end">
                {etikett}
              </text>
            </g>
          ))}
          {geometri.aarsmerker.map(({ x, etikett }) => (
            <g key={etikett}>
              <line className={styles.tick} x1={x} x2={x} y1={geometri.plott.bunn} y2={geometri.plott.bunn + 4} />
              <text className={styles.axis} x={x} y={geometri.hoyde - 8} textAnchor="middle">
                {etikett}
              </text>
            </g>
          ))}
          <clipPath id={klipp}>
            <rect
              x={geometri.plott.venstre}
              y={geometri.plott.topp}
              width={Math.max(0, geometri.plott.hoyre - geometri.plott.venstre)}
              height={Math.max(0, geometri.plott.bunn - geometri.plott.topp)}
            />
          </clipPath>
          <g clipPath={`url(#${klipp})`}>
            {geometri.linjer.map(({ nokkel, trend }, i) =>
              trend ? (
                <line
                  key={nokkel}
                  className={styles.trend}
                  x1={trend.fra.x}
                  y1={trend.fra.y}
                  x2={trend.til.x}
                  y2={trend.til.y}
                  stroke={serier[i].farge}
                />
              ) : null,
            )}
          </g>
          {geometri.linjer.map(({ nokkel, d, punkter }, i) => (
            <g key={nokkel}>
              {d && <path className={styles.line} d={d} stroke={serier[i].farge} />}
              {punkter.map((p) => (
                <circle key={p.x} cx={p.x} cy={p.y} r={2.5} fill={serier[i].farge} />
              ))}
            </g>
          ))}
          {peker && <Hover geometri={geometri} serier={serier} indeks={peker.indeks} />}
          <rect
            x={geometri.plott.venstre}
            y={geometri.plott.topp}
            width={Math.max(0, geometri.plott.hoyre - geometri.plott.venstre)}
            height={Math.max(0, geometri.plott.bunn - geometri.plott.topp)}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setPeker(null)}
          />
        </svg>
      )}
      {peker && (
        <ChartTooltip x={peker.klientX} y={peker.klientY} title={formatMaaned(maaneder[peker.indeks])}>
          {hullIPeker ? (
            <TooltipRow>{gapLabel}</TooltipRow>
          ) : (
            serier.map(({ nokkel, navn, farge, verdier }) => {
              const verdi = verdier[peker.indeks];
              return (
                <TooltipRow key={nokkel} color={farge} value={verdi === null ? "–" : formatKroner(verdi)}>
                  {navn}
                </TooltipRow>
              );
            })
          )}
        </ChartTooltip>
      )}
    </div>
  );
}
