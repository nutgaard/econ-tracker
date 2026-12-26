import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Table.module.css";

type TableProps = { children: ReactNode };

/** Tett tabell med profilens kantlinjer. Rulles sidelengs på smale skjermer. */
export function Table({ children }: TableProps) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>{children}</table>
    </div>
  );
}

type CellProps = { children?: ReactNode; num?: boolean; strong?: boolean };

export function Th({ children, num = false }: CellProps) {
  return <th className={clsx(styles.th, num && styles.num)}>{children}</th>;
}

export function Td({ children, num = false, strong = false }: CellProps) {
  return <td className={clsx(styles.td, num && styles.num, strong && styles.strong)}>{children}</td>;
}

type RowProps = { children: ReactNode; sum?: boolean };

/** En tabellrad. `sum` gir en summeringsrad med strek over. */
export function Tr({ children, sum = false }: RowProps) {
  return <tr className={clsx(sum && styles.sum)}>{children}</tr>;
}
