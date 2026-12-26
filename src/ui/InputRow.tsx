import type { ReactNode } from "react";
import styles from "./InputRow.module.css";

type Props = { children: ReactNode };

/** Et felt med knapper ved siden av, f.eks. «Gjenbruk» eller «Åpne kilden». Feltet tar resten av bredden. */
export function InputRow({ children }: Props) {
  return <div className={styles.row}>{children}</div>;
}
