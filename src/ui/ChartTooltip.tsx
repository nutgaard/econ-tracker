import type { ReactNode } from "react";
import clsx from "clsx";
import { Swatch } from "./Swatch";
import styles from "./ChartTooltip.module.css";

type Props = { x: number; y: number; title: string; children: ReactNode };

/** Lys tooltip ved pekeren. Bytter side i høyre halvdel av skjermen så den ikke havner utenfor. */
export function ChartTooltip({ x, y, title, children }: Props) {
  const venstre = typeof window !== "undefined" && x > window.innerWidth / 2;
  return (
    <div className={clsx(styles.tip, venstre && styles.left)} style={{ left: x, top: y }} role="tooltip">
      <div className={styles.title}>{title}</div>
      {children}
    </div>
  );
}

type RowProps = { color?: string; value?: string; children: ReactNode };

export function TooltipRow({ color, value, children }: RowProps) {
  return (
    <div className={styles.row}>
      {color && <Swatch color={color} />}
      <span className={styles.name}>{children}</span>
      {value && <b className={styles.value}>{value}</b>}
    </div>
  );
}
