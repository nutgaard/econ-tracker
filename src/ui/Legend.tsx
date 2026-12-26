import type { ReactNode } from "react";
import { Swatch } from "./Swatch";
import styles from "./Legend.module.css";

type LegendProps = { children: ReactNode };

/** Tegnforklaring over en graf. */
export function Legend({ children }: LegendProps) {
  return <div className={styles.legend}>{children}</div>;
}

type ItemProps = { color: string; children: ReactNode };

export function LegendItem({ color, children }: ItemProps) {
  return (
    <span className={styles.item}>
      <Swatch color={color} />
      {children}
    </span>
  );
}
