import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Field.module.css";

type Props = { label: string; children: ReactNode; invalid?: boolean };

/** Et skjemafelt med ledetekst over. */
export function Field({ label, children, invalid = false }: Props) {
  return (
    <label className={clsx(styles.field, invalid && styles.invalid)}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}
