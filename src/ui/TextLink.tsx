import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./TextLink.module.css";

type Props = { href: string; children: ReactNode };

export function TextLink({ href, children }: Props) {
  return (
    <Link href={href} className={styles.link}>
      {children}
    </Link>
  );
}
