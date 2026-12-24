import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Status.module.css";

type Props = { tone: "ok" | "error"; children: ReactNode };

/** En kort statuslinje med farget prikk foran. */
export function Status({ tone, children }: Props) {
  return (
    <span className={styles.status}>
      <span className={clsx(styles.dot, styles[tone])} aria-hidden="true" />
      {children}
    </span>
  );
}
