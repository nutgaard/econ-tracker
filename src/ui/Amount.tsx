import { formatKroner } from "./format";
import styles from "./Amount.module.css";

type Props = { value: number };

/** Et beløp i hele kroner, med tall i monospace. */
export function Amount({ value }: Props) {
  return <span className={styles.amount}>{formatKroner(value)}</span>;
}
