import type { ReactNode } from "react";
import { Brand } from "./Brand";
import styles from "./TopBar.module.css";

type Props = { nav?: ReactNode; end?: ReactNode };

export function TopBar({ nav, end }: Props) {
  return (
    <header className={styles.top}>
      <Brand />
      {nav}
      {end && <div className={styles.end}>{end}</div>}
    </header>
  );
}
