import type { ReactNode } from "react";
import styles from "./Warning.module.css";

type Props = { children: ReactNode };

/** En advarsel brukeren må se, f.eks. en avvist innlogging. */
export function Warning({ children }: Props) {
  return (
    <div className={styles.warning} role="alert">
      {children}
    </div>
  );
}
