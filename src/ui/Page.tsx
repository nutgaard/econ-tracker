import type { ReactNode } from "react";
import { classNames } from "./classNames";
import styles from "./Page.module.css";

type Props = { children: ReactNode; narrow?: boolean };

/** Hovedinnholdet på en side, med profilens bredde og avstander. */
export function Page({ children, narrow = false }: Props) {
  return <main className={classNames(styles.page, narrow && styles.narrow)}>{children}</main>;
}
