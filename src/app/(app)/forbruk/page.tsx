import { requireUser } from "@/auth/current-user";
import { hentTransaksjonerForMaaned } from "@/db/bank";
import { erMaaned, type Maaned } from "@/domain/maaned";
import { denneMaaneden } from "@/lib/tid";
import { Button } from "@/ui/Button";
import { formatMaaned } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Maanedsbla } from "@/ui/Maanedsbla";
import { Row } from "@/ui/Row";
import { Transaksjonsliste } from "./Transaksjonsliste";

const lenke = (maaned: Maaned) => `/forbruk?maaned=${maaned}`;

/** Transaksjonene fra banken for én måned. Måneden står i adressen, så den kan blas i og deles. */
export default async function ForbrukPage({ searchParams }: PageProps<"/forbruk">) {
  await requireUser();
  const { maaned: valgt } = await searchParams;
  const denne = denneMaaneden();
  const maaned = typeof valgt === "string" && erMaaned(valgt) ? valgt : denne;
  const transaksjoner = await hentTransaksjonerForMaaned(maaned);

  return (
    <>
      <Maanedsbla maaned={maaned} tittel={`Forbruk ${formatMaaned(maaned)}`} lenke={lenke} siste={denne} />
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
