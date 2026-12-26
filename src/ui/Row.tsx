import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Row.module.css";

type Props = { children: ReactNode; between?: boolean };

/** Elementer side om side. `between` sprer dem til hver sin kant. */
export function Row({ children, between = false }: Props) {
  return <div className={clsx(styles.row, between && styles.between)}>{children}</div>;
}
