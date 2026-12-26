import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Legend.module.css";

/** Seriene i den kategoriske paletten (mørke trinn). */
export type Serie = "series-1" | "series-2" | "series-3" | "series-4" | "series-5";

type LegendProps = { children: ReactNode };

export function Legend({ children }: LegendProps) {
  return <div className={styles.legend}>{children}</div>;
}

type SwatchProps = { serie: Serie };

/** Liten fargeprøve for en serie. */
export function Swatch({ serie }: SwatchProps) {
  return <i className={clsx(styles.swatch, styles[serie])} aria-hidden="true" />;
}

type LegendItemProps = { serie: Serie; children: ReactNode };

export function LegendItem({ serie, children }: LegendItemProps) {
  return (
    <span className={styles.item}>
      <Swatch serie={serie} />
      {children}
    </span>
  );
}
