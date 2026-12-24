import type { ReactNode } from "react";
import styles from "./Label.module.css";

type Props = { children: ReactNode };

export function Label({ children }: Props) {
  return <div className={styles.label}>{children}</div>;
}
