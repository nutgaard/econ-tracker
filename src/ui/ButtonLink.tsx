import type { ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import styles from "./Button.module.css";

type Props = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "ghost";
  /** Lenke til et annet nettsted. Åpnes i ny fane. */
  external?: boolean;
};

/** En lenke som ser ut som en knapp. */
export function ButtonLink({ href, children, variant = "primary", external = false }: Props) {
  if (external) {
    return (
      <a href={href} className={clsx(styles.button, styles[variant])} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={clsx(styles.button, styles[variant])}>
      {children}
    </Link>
  );
}
