import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Button.module.css";

type Props = {
  children: ReactNode;
  variant?: "primary" | "ghost";
  block?: boolean;
};

/** Knapp som sender inn skjemaet den står i. */
export function Button({ children, variant = "primary", block = false }: Props) {
  return (
    <button type="submit" className={clsx(styles.button, styles[variant], block && styles.block)}>
      {children}
    </button>
  );
}
