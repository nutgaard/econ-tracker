import type { ReactNode } from "react";
import styles from "./PageTitle.module.css";

type Props = { children: ReactNode };

export function PageTitle({ children }: Props) {
  return <h1 className={styles.title}>{children}</h1>;
}
