import type { Kursfelt, Stegposisjon } from "@/domain/guide";
import { formatDesimaltall, formatMaaned } from "@/ui/format";
import { Muted } from "@/ui/Muted";
import { Stack } from "@/ui/Stack";
import { fyllHullAction } from "./actions";
import { Guidefelt } from "./Guidefelt";
import { Stegknapper } from "./Stegknapper";

type Props = {
  felt: readonly Kursfelt[];
  maaned: string;
  sisteVirkedag: string;
  kontonavn: ReadonlyMap<number, string>;
  fondsnavn: ReadonlyMap<number, string>;
  posisjon: Stegposisjon;
  ugyldige: ReadonlySet<string>;
};

/** Ledetekst og plassholder for et kursfelt. */
function tekster(f: Kursfelt, { maaned, sisteVirkedag, kontonavn, fondsnavn }: Omit<Props, "felt" | "posisjon" | "ugyldige">) {
  if (f.type === "beholdning") {
    return { label: `BTC-beholdning · ${kontonavn.get(f.kontoId) ?? "Kryptokonto"}`, placeholder: `Antall BTC ${sisteVirkedag}` };
  }
  if ("verdipapirId" in f.maal) {
    return { label: `Andelskurs · ${fondsnavn.get(f.maal.verdipapirId) ?? "Fond"}`, placeholder: `Kurs ${sisteVirkedag}` };
  }
  return f.maal.indeks === "btc-nok"
    ? { label: "BTC/NOK", placeholder: `Kurs ${sisteVirkedag}` }
    : { label: "Boligprisindeks", placeholder: `Indeks for ${formatMaaned(maaned)}` };
}

/** Kurser og beholdninger som ikke kunne hentes. Utkastet regner ut saldoene når de er ført. */
export function KursSteg({ felt, posisjon, ugyldige, ...navn }: Props) {
  return (
    <form action={fyllHullAction.bind(null, "kurser", posisjon.neste ?? "oppsummering")}>
      <Stack>
        {felt.length === 0 && <Muted>Ingen kurser eller beholdninger mangler.</Muted>}
        {felt.map((f) => (
          <Guidefelt
            key={f.navn}
            navn={f.navn}
            {...tekster(f, navn)}
            gjenbruk={f.gjenbruk === null ? null : { verdi: f.gjenbruk, tekst: formatDesimaltall(f.gjenbruk) }}
            kilde={f.kilde}
            ugyldig={ugyldige.has(f.navn)}
          />
        ))}
        <Muted small>Kurser og beholdninger føres på siste virkedag, {navn.sisteVirkedag}.</Muted>
        <Stegknapper posisjon={posisjon} />
      </Stack>
    </form>
  );
}
