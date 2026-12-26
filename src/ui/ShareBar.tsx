import { formatProsent } from "./format";
import styles from "./ShareBar.module.css";

type Props = { share: number };

/** Andel av formue som stolpe og prosent. `share` er mellom 0 og 1. */
export function ShareBar({ share }: Props) {
  const bredde = `${Math.min(Math.max(share, 0), 1) * 100}%`;
  return (
    <div className={styles.share}>
      <div className={styles.bar}>
        <span className={styles.fill} style={{ width: bredde }} />
      </div>
      <span className={styles.num}>{formatProsent(share)}</span>
    </div>
  );
}
