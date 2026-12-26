import type { ReactNode } from "react";
import styles from "./Missing.module.css";

type Props = { children?: ReactNode };

/** Et hull: en verdi som mangler og ikke er funnet på. */
export function Missing({ children = "Mangler" }: Props) {
  return (
    <span className={styles.missing}>
      <span className={styles.icon} aria-hidden="true">
        !
      </span>
      {children}
    </span>
  );
}
