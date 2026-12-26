import type { ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import styles from "./Button.module.css";

type Props = { href: string; children: ReactNode; variant?: "primary" | "ghost" };

/** En lenke som ser ut som en knapp. */
export function ButtonLink({ href, children, variant = "primary" }: Props) {
  return (
    <Link href={href} className={clsx(styles.button, styles[variant])}>
      {children}
    </Link>
  );
}
