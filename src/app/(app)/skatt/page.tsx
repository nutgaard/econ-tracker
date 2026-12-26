import { requireUser } from "@/auth/current-user";
import { hentKontoer } from "@/db/kontoer";
import { hentSkattegrunnlag } from "@/db/skatt";
import { ActionButton } from "@/ui/ActionButton";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Percent } from "@/ui/Percent";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { Stack } from "@/ui/Stack";
import { Table, Td, Th, Tr } from "@/ui/Table";
import { TextLink } from "@/ui/TextLink";
import { Warning } from "@/ui/Warning";
import { fjernVerdsettelsesrabattAction, lagreVerdsettelsesrabattAction } from "./actions";

type NyRabattProps = { eiendelstyper: readonly string[] };

function NyRabatt({ eiendelstyper }: NyRabattProps) {
  if (eiendelstyper.length === 0) {
    return (
      <Muted>
        Sett eiendelstype på kontoene under <TextLink href="/kontoer">Kontoer</TextLink> først.
      </Muted>
    );
  }
  return (
    <form action={lagreVerdsettelsesrabattAction}>
      <Row>
        <Field label="Inntektsår">
          <Input name="aar" placeholder="ÅÅÅÅ" amount required />
        </Field>
        <Field label="Eiendelstype">
          <Select name="eiendelstype" options={eiendelstyper.map((t) => ({ value: t, label: t }))} />
        </Field>
        <Field label="Rabatt i prosent">
          <Input name="sats" placeholder="F.eks. 20" amount required />
        </Field>
        <Button>Lagre</Button>
      </Row>
    </form>
  );
}

export default async function SkattPage({ searchParams }: PageProps<"/skatt">) {
  await requireUser();
  const { ugyldig } = await searchParams;
  const [kontoer, { verdsettelsesrabatter }] = await Promise.all([hentKontoer(), hentSkattegrunnlag()]);
  const eiendelstyper = [...new Set(kontoer.flatMap((k) => (k.eiendelstype ? [k.eiendelstype] : [])))].sort();

  return (
    <>
      {ugyldig && <Warning>Noen verdier kunne ikke leses. Ingenting er lagret.</Warning>}
      <Card title="Verdsettelsesrabatt">
        <Stack>
          <Muted>
            Rabatten gjelder per inntektsår og eiendelstype. Typer uten rabatt, som krypto, regnes med full verdi.
            Mangler satsen for et år, brukes satsen fra året før. Bolig regnes med formuesverdien under{" "}
            <TextLink href="/bolig">Bolig</TextLink>.
          </Muted>
          <NyRabatt eiendelstyper={eiendelstyper} />
          {verdsettelsesrabatter.length > 0 && (
            <Table>
              <thead>
                <Tr>
                  <Th>Inntektsår</Th>
                  <Th>Eiendelstype</Th>
                  <Th num>Rabatt</Th>
                  <Th />
                </Tr>
              </thead>
              <tbody>
                {verdsettelsesrabatter.map((r) => (
                  <Tr key={`${r.aar}-${r.eiendelstype}`}>
                    <Td>{r.aar}</Td>
                    <Td>{r.eiendelstype}</Td>
                    <Td num>
                      <Percent value={r.sats} />
                    </Td>
                    <Td num>
                      <ActionButton
                        action={fjernVerdsettelsesrabattAction.bind(null, r.aar, r.eiendelstype)}
                        variant="ghost"
                      >
                        Fjern
                      </ActionButton>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Stack>
      </Card>
    </>
  );
}
