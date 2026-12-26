import { requireUser } from "@/auth/current-user";
import { hentFondstransaksjoner, hentKurser, hentVerdipapirer } from "@/db/fond";
import { hentKontoer } from "@/db/kontoer";
import { fondskonto } from "@/domain/fond";
import { iDag } from "@/lib/tid";
import { Muted } from "@/ui/Muted";
import { PageTitle } from "@/ui/PageTitle";
import { Row } from "@/ui/Row";
import { Warning } from "@/ui/Warning";
import type { Fondsskjema } from "./actions";
import { Fondskontokort } from "./Fondskontokort";
import { NyFondskonto } from "./Fondskontoer";
import { Fondstransaksjoner, NyFondstransaksjon } from "./Transaksjoner";
import { Verdipapirer } from "./Verdipapirer";

export default async function FondPage({ searchParams }: PageProps<"/fond">) {
  await requireUser();
  const { skjema, ugyldig } = await searchParams;
  const ugyldigeFor = (s: Fondsskjema) =>
    new Set(skjema === s ? String(ugyldig ?? "").split(",").filter(Boolean) : []);

  const [kontoer, verdipapirer, transaksjoner, kurser] = await Promise.all([
    hentKontoer(),
    hentVerdipapirer(),
    hentFondstransaksjoner(),
    hentKurser(),
  ]);
  const dato = iDag();
  const fondskontoer = kontoer.filter((k) => k.fondskonto && !k.avsluttet);
  const kandidater = kontoer.filter((k) => !k.fondskonto && k.kryptokilde === null && !k.avsluttet && k.kategori === "finansielle_investeringer");
  const fondsnavn = new Map(verdipapirer.map((v) => [v.id, v.navn]));
  const kontonavn = new Map(kontoer.map((k) => [k.id, k.navn]));

  return (
    <>
      <Row between>
        <PageTitle>Fond</PageTitle>
        <Muted>Status per {dato}</Muted>
      </Row>
      {ugyldig && <Warning>Noen felt kunne ikke leses. Ingenting er lagret.</Warning>}
      {fondskontoer.map((k) => (
        <Fondskontokort
          key={k.id}
          navn={k.navn}
          status={fondskonto({ kontoId: k.id, dato, transaksjoner, kurser })}
          fondsnavn={fondsnavn}
        />
      ))}
      <NyFondstransaksjon
        fondskontoer={fondskontoer}
        verdipapirer={verdipapirer}
        iDag={dato}
        ugyldige={ugyldigeFor("transaksjon")}
      />
      <Verdipapirer verdipapirer={verdipapirer} kurser={kurser} iDag={dato} ugyldigeKursfelt={ugyldigeFor("kurs")} />
      <NyFondskonto kandidater={kandidater} />
      <Fondstransaksjoner transaksjoner={transaksjoner} kontonavn={kontonavn} fondsnavn={fondsnavn} />
    </>
  );
}
