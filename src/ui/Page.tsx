import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Page.module.css";

type Props = { children: ReactNode; narrow?: boolean };

/** Hovedinnholdet på en side, med profilens bredde og avstander. */
export function Page({ children, narrow = false }: Props) {
  return <main className={clsx(styles.page, narrow && styles.narrow)}>{children}</main>;
}
