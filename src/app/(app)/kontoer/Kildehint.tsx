import { KILDEVALGNAVN, type Kildevalg } from "@/domain/kontotype";
import { Card } from "@/ui/Card";
import { Muted } from "@/ui/Muted";
import { TextLink } from "@/ui/TextLink";

type Props = { title: string; valg: readonly Kildevalg[] };

/** Viser hvor kilden for en konto velges. Kontotypen velges bare på kontosiden. */
export function Kildehint({ title, valg }: Props) {
  return (
    <Card title={title}>
      <Muted>
        Velg kilden {valg.map((v) => `«${KILDEVALGNAVN[v]}»`).join(" eller ")} for en konto med kategorien Finansielle
        investeringer under <TextLink href="/kontoer">Kontoer</TextLink>. Saldoer som allerede er ført, blir stående.
      </Muted>
    </Card>
  );
}
