import { requireUser } from "@/auth/current-user";
import { hentBankkontoer, hentTilkoblingsutlop } from "@/db/bank";
import { hentKildestatuser } from "@/db/kildestatus";
import { hentKontoer } from "@/db/kontoer";
import { bankmeldinger, lesBankfeil, tilkoblingsstatus, type Bankfeilkode } from "@/domain/bank";
import { PageTitle } from "@/ui/PageTitle";
import { Warning } from "@/ui/Warning";
import { Bankkontoer } from "./Bankkontoer";
import { Tilkobling } from "./Tilkobling";

const FEILTEKST: Record<Bankfeilkode, string> = {
  oppsett: "Bankkoblingen er ikke satt opp. Sjekk miljøvariablene SB1_* og BANK_TOKEN_KEY (se .env.example).",
  avbrutt: "Innloggingen hos banken ble avbrutt. Ingenting er lagret.",
  tilstand: "Svaret fra banken hørte ikke til en innlogging du startet her. Prøv igjen.",
  veksling: "Banken godtok ikke innloggingen. Prøv igjen; koden fra banken gjelder bare i to minutter.",
};

export default async function BankPage({ searchParams }: PageProps<"/bank">) {
  await requireUser();
  const feil = lesBankfeil((await searchParams).feil);
  const [utlop, bankkontoer, kontoer, statuser] = await Promise.all([
    hentTilkoblingsutlop(),
    hentBankkontoer(),
    hentKontoer(),
    hentKildestatuser(),
  ]);

  return (
    <>
      <PageTitle>Banken</PageTitle>
      {feil && <Warning>{FEILTEKST[feil]}</Warning>}
      <Tilkobling status={tilkoblingsstatus(utlop, new Date())} />
      <Bankkontoer bankkontoer={bankkontoer} kontoer={kontoer} meldinger={bankmeldinger(statuser)} />
    </>
  );
}
