"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import styles from "./Nav.module.css";

type NavProps = { children: ReactNode };

export function Nav({ children }: NavProps) {
  return <nav className={styles.nav}>{children}</nav>;
}

type NavLinkProps = { href: string; children: ReactNode };

/** Lenke i toppmenyen. Er aktiv på siden selv og sidene under den. */
export function NavLink({ href, children }: NavLinkProps) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <Link href={href} className={clsx(styles.link, active && styles.active)} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}
