import { formatProsent } from "./format";
import styles from "./Amount.module.css";

type Props = { value: number };

/** En andel som prosent med én desimal, med tall i monospace. */
export function Percent({ value }: Props) {
  return <span className={styles.amount}>{formatProsent(value)}</span>;
}
