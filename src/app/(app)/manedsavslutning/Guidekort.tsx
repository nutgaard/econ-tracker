import type { ReactNode } from "react";
import { STEGNAVN, type Steg, type Stegposisjon } from "@/domain/guide";
import { Card } from "@/ui/Card";
import { formatMaaned } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { Progress } from "@/ui/Progress";

type Props = { maaned: string; steg: Steg; posisjon: Stegposisjon; children: ReactNode };

/** Kortet rundt et steg i guiden: tittel, hvilket steg du er på og fremdriften. */
export function Guidekort({ maaned, steg, posisjon, children }: Props) {
  const { nummer, antall } = posisjon;
  return (
    <Card
      title={`Månedsavslutning · ${formatMaaned(maaned)}`}
      end={
        <Muted small>
          {nummer === null ? STEGNAVN[steg] : `Steg ${nummer} av ${antall} · ${STEGNAVN[steg]}`}
        </Muted>
      }
    >
      {antall > 1 && nummer !== null && <Progress value={nummer / antall} label="Fremdrift i guiden" />}
      {children}
    </Card>
  );
}
