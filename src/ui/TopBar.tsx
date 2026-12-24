import type { ReactNode } from "react";
import { Brand } from "./Brand";
import styles from "./TopBar.module.css";

type Props = { end?: ReactNode };

export function TopBar({ end }: Props) {
  return (
    <header className={styles.top}>
      <Brand />
      {end && <div className={styles.end}>{end}</div>}
    </header>
  );
}
