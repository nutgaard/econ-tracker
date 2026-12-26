import clsx from "clsx";
import { KILDENAVN, type Kilde } from "@/domain/konto";
import styles from "./SourceBadge.module.css";

const IKON: Record<Kilde, string> = { hentet: "↓", utregnet: "ƒ", manuell: "✎" };

type Props = { source: Kilde };

/** Viser hvor en saldo kommer fra. */
export function SourceBadge({ source }: Props) {
  return (
    <span className={clsx(styles.badge, styles[source])}>
      <span className={styles.icon} aria-hidden="true">
        {IKON[source]}
      </span>
      {KILDENAVN[source]}
    </span>
  );
}
