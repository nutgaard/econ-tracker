import clsx from "clsx";
import type { GodRetning } from "@/domain/formueserier";
import { formatEndring, formatProsent } from "./format";
import styles from "./Delta.module.css";

type Props = { value: number; percent?: number | null; godRetning?: GodRetning };

/**
 * En endring i kroner med fortegn, farget etter om den er god for formuen: grønn når den går
 * i god retning, rød når den går motsatt vei, dempet ved 0. Prosent i parentes.
 */
export function Delta({ value, percent = null, godRetning = "opp" }: Props) {
  const fortegn = Math.sign(Math.round(value)) * (godRetning === "opp" ? 1 : -1);
  return (
    <span className={clsx(styles.delta, fortegn > 0 && styles.pos, fortegn < 0 && styles.neg)}>
      {formatEndring(value)}
      {percent !== null && ` (${formatProsent(percent)})`}
    </span>
  );
}
