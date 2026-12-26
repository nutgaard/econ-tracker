import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Muted.module.css";

type Props = { children: ReactNode; small?: boolean };

/** Dempet tekst, f.eks. en kategori under kontonavnet. `small` legger den på egen linje. */
export function Muted({ children, small = false }: Props) {
  return <span className={clsx(styles.muted, small && styles.small)}>{children}</span>;
}
