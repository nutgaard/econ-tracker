import type { Konto } from "@/db/kontoer";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { gjorTilFondskontoAction } from "./actions";

type Props = { kandidater: readonly Konto[] };

/** Gjør en konto for finansielle investeringer til fondskonto, så saldoen regnes ut. */
export function NyFondskonto({ kandidater }: Props) {
  return (
    <Card title="Fondskonto">
      {kandidater.length === 0 ? (
        <Muted>Opprett en konto med kategorien Finansielle investeringer under Kontoer for å føre fond på den.</Muted>
      ) : (
        <form action={gjorTilFondskontoAction}>
          <Row>
            <Field label="Konto">
              <Select name="kontoId" options={kandidater.map((k) => ({ value: String(k.id), label: k.navn }))} />
            </Field>
            <Button variant="ghost">Gjør til fondskonto</Button>
          </Row>
          <Muted small>Saldoen regnes da ut som beholdning × andelskurs. Saldoer som allerede er ført, blir stående.</Muted>
        </form>
      )}
    </Card>
  );
}
