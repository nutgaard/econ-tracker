import { requireUser } from "@/auth/current-user";
import { hentTransaksjonerForMaaned } from "@/db/bank";
import { erMaaned, forrigeMaaned, nesteMaaned } from "@/domain/maaned";
import { denneMaaneden } from "@/lib/tid";
import { Button } from "@/ui/Button";
import { ButtonLink } from "@/ui/ButtonLink";
import { formatMaaned } from "@/ui/format";
import { Input } from "@/ui/Input";
import { PageTitle } from "@/ui/PageTitle";
import { Row } from "@/ui/Row";
import { Transaksjonsliste } from "./Transaksjonsliste";

const lenke = (maaned: string) => `/forbruk?maaned=${maaned}`;

/** Transaksjonene fra banken for én måned. Måneden står i adressen, så den kan blas i og deles. */
export default async function ForbrukPage({ searchParams }: PageProps<"/forbruk">) {
  await requireUser();
  const { maaned: valgt } = await searchParams;
  const denne = denneMaaneden();
  const maaned = typeof valgt === "string" && erMaaned(valgt) ? valgt : denne;
  const transaksjoner = await hentTransaksjonerForMaaned(maaned);
  const neste = nesteMaaned(maaned);

  return (
    <>
      <Row between>
        <ButtonLink href={lenke(forrigeMaaned(maaned))} variant="ghost">
          ← {formatMaaned(forrigeMaaned(maaned))}
        </ButtonLink>
        <PageTitle>Forbruk {formatMaaned(maaned)}</PageTitle>
        {neste <= denne ? (
          <ButtonLink href={lenke(neste)} variant="ghost">
            {formatMaaned(neste)} →
          </ButtonLink>
        ) : (
          <span />
        )}
      </Row>
      <form action="/forbruk">
        <Row>
          <Input name="maaned" type="month" label="Måned" defaultValue={maaned} />
          <Button variant="ghost">Vis måned</Button>
        </Row>
      </form>
      <Transaksjonsliste transaksjoner={transaksjoner} maaned={maaned} />
    </>
  );
}
