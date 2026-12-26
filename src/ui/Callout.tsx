import type { ReactNode } from "react";
import styles from "./Callout.module.css";

type Props = { children: ReactNode; action?: ReactNode };

/** En melding som ber om handling, f.eks. hull i månedsavslutningen, med en knapp til høyre. */
export function Callout({ children, action }: Props) {
  return (
    <section className={styles.callout} role="status">
      <span className={styles.icon} aria-hidden="true">
        !
      </span>
      <div className={styles.text}>{children}</div>
      {action}
    </section>
  );
}
