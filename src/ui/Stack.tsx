import type { ReactNode } from "react";
import styles from "./Stack.module.css";

type Props = { children: ReactNode };

export function Stack({ children }: Props) {
  return <div className={styles.stack}>{children}</div>;
}
