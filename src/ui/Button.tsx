import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Button.module.css";

type Props = {
  children: ReactNode;
  variant?: "primary" | "ghost";
  block?: boolean;
  /** Med onClick er knappen en vanlig knapp og sender ikke inn skjemaet. */
  onClick?: () => void;
};

/** Knapp som sender inn skjemaet den står i, eller kjører onClick. */
export function Button({ children, variant = "primary", block = false, onClick }: Props) {
  return (
    <button type={onClick ? "button" : "submit"} onClick={onClick} className={clsx(styles.button, styles[variant], block && styles.block)}>
      {children}
    </button>
  );
}
