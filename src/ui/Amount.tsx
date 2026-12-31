import { formatKroner, formatKronerOgOre } from "./format";
import styles from "./Amount.module.css";

type Props = { value: number; ore?: boolean };

/** Et beløp i hele kroner, med tall i monospace. `ore` tar med øre, f.eks. for en transaksjon. */
export function Amount({ value, ore = false }: Props) {
  return <span className={styles.amount}>{ore ? formatKronerOgOre(value) : formatKroner(value)}</span>;
}
