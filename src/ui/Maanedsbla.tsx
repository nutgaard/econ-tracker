import { forrigeMaaned, nesteMaaned, type Maaned } from "@/domain/maaned";
import { ButtonLink } from "./ButtonLink";
import { formatMaaned } from "./format";
import { PageTitle } from "./PageTitle";
import { Row } from "./Row";

type Props = {
  maaned: Maaned;
  tittel: string;
  /** Adressen til en måned. */
  lenke: (maaned: Maaned) => string;
  /** Siste måned det kan blas til. Uten den kan det blas fritt. */
  siste?: Maaned;
};

/** Sidetittelen med lenker til forrige og neste måned på hver side. */
export function Maanedsbla({ maaned, tittel, lenke, siste }: Props) {
  const forrige = forrigeMaaned(maaned);
  const neste = nesteMaaned(maaned);
  return (
    <Row between>
      <ButtonLink href={lenke(forrige)} variant="ghost">
        ← {formatMaaned(forrige)}
      </ButtonLink>
      <PageTitle>{tittel}</PageTitle>
      {siste === undefined || neste <= siste ? (
        <ButtonLink href={lenke(neste)} variant="ghost">
          {formatMaaned(neste)} →
        </ButtonLink>
      ) : (
        <span />
      )}
    </Row>
  );
}
