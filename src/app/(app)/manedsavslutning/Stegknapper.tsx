import type { Stegposisjon } from "@/domain/guide";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { Row } from "@/ui/Row";

type Props = {
  posisjon: Stegposisjon;
  /** Uten skjema er Neste en lenke til neste steg. Ellers sender den inn skjemaet steget står i. */
  lenke?: boolean;
};

const href = (steg: string) => `/manedsavslutning?steg=${steg}`;

/** Tilbake til venstre og Neste til høyre. */
export function Stegknapper({ posisjon, lenke = false }: Props) {
  const neste = posisjon.neste ?? "oppsummering";
  return (
    <Row between>
      {posisjon.forrige ? (
        <ButtonLink href={href(posisjon.forrige)} variant="ghost">
          Tilbake
        </ButtonLink>
      ) : (
        <span />
      )}
      {lenke ? <ButtonLink href={href(neste)}>Neste</ButtonLink> : <Button>Neste</Button>}
    </Row>
  );
}
