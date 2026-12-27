import type { Tilkoblingsstatus } from "@/domain/bank";
import { datoFor } from "@/lib/tid";
import { ActionButton } from "@/ui/ActionButton";
import { Card } from "@/ui/Card";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Status } from "@/ui/Status";
import { kobleTilBankenAction } from "./actions";

type Props = { status: Tilkoblingsstatus };

function Statuslinje({ status }: Props) {
  switch (status.type) {
    case "ikke koblet":
      return <Status tone="error">Ikke koblet til</Status>;
    case "utløpt":
      return <Status tone="error">Tilgangen gikk ut {datoFor(status.utloper)}</Status>;
    case "koblet":
      return <Status tone="ok">Koblet til, tilgangen gjelder til {datoFor(status.utloper)}</Status>;
  }
}

/** Om banken er koblet til, og knappen som starter BankID-innloggingen. */
export function Tilkobling({ status }: Props) {
  return (
    <Card title="SpareBank 1">
      <Row between>
        <Statuslinje status={status} />
        <ActionButton action={kobleTilBankenAction} variant={status.type === "koblet" ? "ghost" : "primary"}>
          {status.type === "ikke koblet" ? "Koble til banken" : "Koble til på nytt"}
        </ActionButton>
      </Row>
      <Muted small>
        Du logger inn med BankID hos banken og kommer tilbake hit. Den daglige jobben henter saldoene på kontoene som er
        knyttet nedenfor. Tilgangen brukes bare til å lese.
      </Muted>
    </Card>
  );
}
