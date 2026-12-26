"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";

type Props = { target: string; value: string; children: ReactNode };

/** Fyller feltet med id `target` med `value`, f.eks. saldoen fra forrige måned. */
export function ReuseButton({ target, value, children }: Props) {
  function fyll() {
    const felt = document.getElementById(target);
    if (felt instanceof HTMLInputElement) {
      felt.value = value;
      felt.focus();
    }
  }
  return (
    <Button variant="ghost" onClick={fyll}>
      {children}
    </Button>
  );
}
