import clsx from "clsx";
import { formatEndring, formatProsent } from "./format";
import styles from "./Delta.module.css";

type Props = { value: number; percent?: number | null };

/** En endring i kroner med fortegn: grønn opp, rød ned og dempet ved 0. Prosent i parentes. */
export function Delta({ value, percent = null }: Props) {
  const rundet = Math.round(value);
  return (
    <span className={clsx(styles.delta, rundet > 0 && styles.pos, rundet < 0 && styles.neg)}>
      {formatEndring(value)}
      {percent !== null && ` (${formatProsent(percent)})`}
    </span>
  );
}
