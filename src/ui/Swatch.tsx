import styles from "./Swatch.module.css";

type Props = { color: string };

/** Liten fargefirkant som knytter en tekst til en serie i en graf. */
export function Swatch({ color }: Props) {
  return <i className={styles.swatch} style={{ background: color }} aria-hidden />;
}
