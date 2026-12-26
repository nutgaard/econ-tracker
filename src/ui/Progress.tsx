import styles from "./Progress.module.css";

type Props = { value: number; label: string };

/** Fremdrift som en tynn stolpe, f.eks. stegene i en guide. `value` er mellom 0 og 1. */
export function Progress({ value, label }: Props) {
  const prosent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={styles.track} role="progressbar" aria-label={label} aria-valuenow={prosent} aria-valuemin={0} aria-valuemax={100}>
      <span className={styles.fill} style={{ width: `${prosent}%` }} />
    </div>
  );
}
