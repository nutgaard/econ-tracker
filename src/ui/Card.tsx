import type { ReactNode } from "react";
import styles from "./Card.module.css";

type Props = { title?: string; end?: ReactNode; children: ReactNode };

/** Et kort med valgfri tittel og innhold til høyre i tittellinjen. */
export function Card({ title, end, children }: Props) {
  return (
    <section className={styles.card}>
      {(title || end) && (
        <div className={styles.head}>
          {title && <h2 className={styles.title}>{title}</h2>}
          {end}
        </div>
      )}
      {children}
    </section>
  );
}
