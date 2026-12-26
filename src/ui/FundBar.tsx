import type { ReactNode } from "react";
import type { Fondsstolpe } from "./fondsstolper";
import styles from "./FundBar.module.css";

type FundProps = { name: string; value: ReactNode; children: ReactNode };

/** Ett fond i fondsvisningen: navn og verdi over stolpen. */
export function Fund({ name, value, children }: FundProps) {
  return (
    <div className={styles.fund}>
      <div className={styles.head}>
        <span className={styles.name}>{name}</span>
        <span className={styles.value}>{value}</span>
      </div>
      {children}
    </div>
  );
}

const prosent = (andel: number) => `${andel * 100}%`;

type StackedBarProps = { stolpe: Fondsstolpe; label: string };

/** Nettoinnskudd og avkastning stablet. Et tap vises som en tom ramme etter nåverdien. */
export function StackedBar({ stolpe, label }: StackedBarProps) {
  return (
    <div className={styles.stack} role="img" aria-label={label}>
      {stolpe.innskudd > 0 && <span className={styles.innskudd} style={{ width: prosent(stolpe.innskudd) }} />}
      {stolpe.avkastning > 0 && <span className={styles.avkastning} style={{ width: prosent(stolpe.avkastning) }} />}
      {stolpe.tap > 0 && <span className={styles.tap} style={{ width: prosent(stolpe.tap) }} />}
    </div>
  );
}

type FundMetaProps = { children: ReactNode };

/** Dempet linje under stolpen, spredt til hver sin kant. */
export function FundMeta({ children }: FundMetaProps) {
  return <div className={styles.meta}>{children}</div>;
}
