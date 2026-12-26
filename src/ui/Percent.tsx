import { formatProsent } from "./format";
import styles from "./Percent.module.css";

type Props = { value: number };

/** En andel som prosent med én desimal, med tall i monospace. */
export function Percent({ value }: Props) {
  return <span className={styles.percent}>{formatProsent(value)}</span>;
}
