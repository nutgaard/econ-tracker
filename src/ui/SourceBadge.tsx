import clsx from "clsx";
import { KILDENAVN, type Kilde } from "@/domain/konto";
import styles from "./SourceBadge.module.css";

const IKON: Record<Kilde, string> = { hentet: "↓", utregnet: "ƒ", manuell: "✎" };

type Props = { source: Kilde; overridden?: boolean };

/** Viser hvor en saldo kommer fra, og om en hentet eller utregnet saldo er overstyrt for hånd. */
export function SourceBadge({ source, overridden = false }: Props) {
  return (
    <span className={clsx(styles.badge, styles[source])}>
      <span className={styles.icon} aria-hidden="true">
        {IKON[source]}
      </span>
      {KILDENAVN[source]}
      {overridden && <span className={styles.overridden}>· overstyrt</span>}
    </span>
  );
}
