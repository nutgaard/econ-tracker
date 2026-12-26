import type { Saldofelt, Stegposisjon } from "@/domain/guide";
import { erGjeld, type Kategori } from "@/domain/konto";
import { formatKroner } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { Stack } from "@/ui/Stack";
import { fyllHullAction } from "./actions";
import { Guidefelt } from "./Guidefelt";
import { Stegknapper } from "./Stegknapper";

type Props = {
  felt: readonly Saldofelt[];
  kontoer: ReadonlyMap<number, { navn: string; kategori: Kategori }>;
  posisjon: Stegposisjon;
  ugyldige: ReadonlySet<string>;
};

/** Saldoene som må føres manuelt: bankkontoer, gjeld og annet uten automatisk kilde. */
export function SaldoSteg({ felt, kontoer, posisjon, ugyldige }: Props) {
  return (
    <form action={fyllHullAction.bind(null, "saldoer", posisjon.neste ?? "oppsummering")}>
      <Stack>
        {felt.length === 0 && <Muted>Ingen saldoer mangler.</Muted>}
        {felt.map((f) => {
          const konto = kontoer.get(f.kontoId);
          return (
            <Guidefelt
              key={f.navn}
              navn={f.navn}
              label={konto?.navn ?? "Konto"}
              placeholder={konto && erGjeld(konto.kategori) ? "Restgjeld" : "Saldo"}
              gjenbruk={f.gjenbruk === null ? null : { verdi: f.gjenbruk, tekst: formatKroner(f.gjenbruk) }}
              ugyldig={ugyldige.has(f.navn)}
            />
          );
        })}
        <Muted small>Gjeld føres som positivt beløp. Et tomt felt lar hullet stå.</Muted>
        <Stegknapper posisjon={posisjon} />
      </Stack>
    </form>
  );
}
