import { requireUser } from "@/auth/current-user";
import { hentKontoer } from "@/db/kontoer";
import { hentKryptobeholdninger } from "@/db/krypto";
import { hentIndekskurser } from "@/db/kurser";
import { indekskursFor } from "@/domain/indekskurs";
import { kryptostatus } from "@/domain/krypto";
import { iDag } from "@/lib/tid";
import { Muted } from "@/ui/Muted";
import { PageTitle } from "@/ui/PageTitle";
import { Row } from "@/ui/Row";
import { Warning } from "@/ui/Warning";
import type { Kryptoskjema } from "./actions";
import { Kryptokontoer } from "./Kryptokontoer";
import { NyBeholdning, NyBtcKurs, NyKryptokonto } from "./Skjemaer";

export default async function KryptoPage({ searchParams }: PageProps<"/krypto">) {
  await requireUser();
  const { skjema, ugyldig } = await searchParams;
  const ugyldigeFor = (s: Kryptoskjema) =>
    new Set(skjema === s ? String(ugyldig ?? "").split(",").filter(Boolean) : []);

  const [kontoer, beholdninger, kurser] = await Promise.all([
    hentKontoer(),
    hentKryptobeholdninger(),
    hentIndekskurser("btc-nok"),
  ]);
  const dato = iDag();
  const kryptokontoer = kontoer.filter((k) => k.kryptokilde !== null && !k.avsluttet);
  const kandidater = kontoer.filter(
    (k) => k.kryptokilde === null && !k.fondskonto && !k.avsluttet && k.kategori === "finansielle_investeringer",
  );

  return (
    <>
      <Row between>
        <PageTitle>Krypto</PageTitle>
        <Muted>Status per {dato}</Muted>
      </Row>
      {ugyldig && <Warning>Noen felt kunne ikke leses. Ingenting er lagret.</Warning>}
      <Kryptokontoer
        kontoer={kryptokontoer.map((konto) => ({
          konto,
          status: kryptostatus({ kontoId: konto.id, dato, beholdninger, kurser }),
        }))}
      />
      <NyBeholdning kryptokontoer={kryptokontoer} iDag={dato} ugyldige={ugyldigeFor("beholdning")} />
      <NyBtcKurs sisteKurs={indekskursFor(kurser, "btc-nok", dato)} iDag={dato} ugyldige={ugyldigeFor("kurs")} />
      <NyKryptokonto kandidater={kandidater} />
    </>
  );
}
