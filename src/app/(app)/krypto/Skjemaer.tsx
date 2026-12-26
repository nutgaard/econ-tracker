import type { Konto } from "@/db/kontoer";
import type { Indekskurs } from "@/domain/indekskurs";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Field } from "@/ui/Field";
import { formatDesimaltall } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Muted } from "@/ui/Muted";
import { Row } from "@/ui/Row";
import { Select } from "@/ui/Select";
import { SourceBadge } from "@/ui/SourceBadge";
import { Stack } from "@/ui/Stack";
import { gjorTilKryptokontoAction, lagreBeholdningAction, lagreBtcKursAction } from "./actions";

type BeholdningProps = { kryptokontoer: readonly Konto[]; iDag: string; ugyldige: ReadonlySet<string> };

/** Beholdningen føres for hånd når Coinbase ikke svarer, eller for kontoer uten automatisk kilde. */
export function NyBeholdning({ kryptokontoer, iDag, ugyldige }: BeholdningProps) {
  if (kryptokontoer.length === 0) return null;
  return (
    <Card title="Før beholdning">
      <form action={lagreBeholdningAction}>
        <Stack>
          <Row>
            <Field label="Konto" invalid={ugyldige.has("kontoId")}>
              <Select name="kontoId" options={kryptokontoer.map((k) => ({ value: String(k.id), label: k.navn }))} />
            </Field>
            <Field label="Dato" invalid={ugyldige.has("dato")}>
              <Input name="dato" type="date" defaultValue={iDag} required invalid={ugyldige.has("dato")} />
            </Field>
            <Field label="Antall BTC" invalid={ugyldige.has("antall")}>
              <Input name="antall" placeholder="0,00000000" amount required invalid={ugyldige.has("antall")} />
            </Field>
            <Button>Før beholdning</Button>
          </Row>
          <Muted small>En manuell beholdning går foran en hentet samme dag, og gjelder til en nyere finnes.</Muted>
        </Stack>
      </form>
    </Card>
  );
}

type KursProps = { sisteKurs: Indekskurs | null; iDag: string; ugyldige: ReadonlySet<string> };

/** BTC/NOK føres for hånd når Coinbases spotpris ikke kunne hentes. */
export function NyBtcKurs({ sisteKurs, iDag, ugyldige }: KursProps) {
  return (
    <Card
      title="BTC/NOK"
      end={
        sisteKurs ? (
          <Row>
            <Muted small>
              {formatDesimaltall(sisteKurs.verdi)} · {sisteKurs.dato}
            </Muted>
            <SourceBadge source={sisteKurs.kilde} />
          </Row>
        ) : (
          <Muted small>Ingen kurs ennå</Muted>
        )
      }
    >
      <form action={lagreBtcKursAction}>
        <Row>
          <Field label="Dato" invalid={ugyldige.has("dato")}>
            <Input name="dato" type="date" defaultValue={iDag} required invalid={ugyldige.has("dato")} />
          </Field>
          <Field label="Kurs i NOK" invalid={ugyldige.has("verdi")}>
            <Input name="verdi" placeholder="Kurs" amount required invalid={ugyldige.has("verdi")} />
          </Field>
          <Button variant="ghost">Før kurs</Button>
        </Row>
      </form>
    </Card>
  );
}

type KryptokontoProps = { kandidater: readonly Konto[] };

/** Gjør en konto for finansielle investeringer til kryptokonto, så saldoen regnes ut. */
export function NyKryptokonto({ kandidater }: KryptokontoProps) {
  return (
    <Card title="Kryptokonto">
      {kandidater.length === 0 ? (
        <Muted>Opprett en konto med kategorien Finansielle investeringer under Kontoer for å føre krypto på den.</Muted>
      ) : (
        <form action={gjorTilKryptokontoAction}>
          <Stack>
            <Row>
              <Field label="Konto">
                <Select name="kontoId" options={kandidater.map((k) => ({ value: String(k.id), label: k.navn }))} />
              </Field>
              <Field label="Beholdning">
                <Select
                  name="kryptokilde"
                  options={[
                    { value: "coinbase", label: "Hentes fra Coinbase" },
                    { value: "manuell", label: "Føres manuelt" },
                  ]}
                />
              </Field>
              <Button variant="ghost">Gjør til kryptokonto</Button>
            </Row>
            <Muted small>
              Saldoen regnes da ut som beholdning × BTC/NOK, uten verdsettelsesrabatt. Saldoer som allerede er ført, blir
              stående.
            </Muted>
          </Stack>
        </form>
      )}
    </Card>
  );
}
