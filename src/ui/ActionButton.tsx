import type { ReactNode } from "react";
import { Button } from "./Button";

type Props = {
  action: () => Promise<void>;
  children: ReactNode;
  variant?: "primary" | "ghost";
  block?: boolean;
};

/** En knapp som kjører en server-handling når den trykkes. */
export function ActionButton({ action, children, variant, block }: Props) {
  return (
    <form action={action}>
      <Button variant={variant} block={block}>
        {children}
      </Button>
    </form>
  );
}
