import type { Konto } from "@/db/kontoer";
import { erGjeld, KATEGORINAVN } from "@/domain/konto";
import type { Saldoskjemarad } from "@/domain/maanedsskjema";
import { saldofeltnavn } from "@/domain/saldoskjema";
import { formatBelopForFelt } from "@/ui/format";
import { Input } from "@/ui/Input";
import { Missing } from "@/ui/Missing";
import { Muted } from "@/ui/Muted";
import { ShareBar } from "@/ui/ShareBar";
import { SourceBadge } from "@/ui/SourceBadge";
import { Td, Tr } from "@/ui/Table";
import { Hullhint } from "./Hullhint";

type KildecelleProps = { rad: Saldoskjemarad };

function Kildecelle({ rad }: KildecelleProps) {
  const saldo = rad.fort ?? rad.automatisk;
  if (saldo) return <SourceBadge source={saldo.kilde} overridden={Boolean(saldo.overstyrt)} />;
  return rad.mangler ? <Missing /> : <Muted>–</Muted>;
}

type SaldofeltProps = { konto: Konto; rad: Saldoskjemarad; ugyldig: boolean };

/** Feltet viser en ført saldo. Ellers står den hentede eller utregnede saldoen som plassholder. */
function Saldofelt({ konto, rad, ugyldig }: SaldofeltProps) {
  const plassholder = rad.automatisk
    ? formatBelopForFelt(rad.automatisk.belop)
    : erGjeld(konto.kategori)
      ? "Restgjeld"
      : "Saldo";
  return (
    <>
      <Input
        name={saldofeltnavn(konto.id)}
        label={`Saldo for ${konto.navn}`}
        defaultValue={rad.fort ? formatBelopForFelt(rad.fort.belop) : ""}
        placeholder={plassholder}
        amount
        invalid={ugyldig}
      />
      {!rad.fort && rad.hull && rad.hull.type !== "manuell" && <Hullhint hull={rad.hull} />}
    </>
  );
}

type Props = { konto: Konto; rad: Saldoskjemarad; ugyldig: boolean };

export function Saldorad({ konto, rad, ugyldig }: Props) {
  return (
    <Tr>
      <Td>
        {konto.navn}
        <Muted small>{KATEGORINAVN[konto.kategori]}</Muted>
      </Td>
      <Td>
        <Kildecelle rad={rad} />
      </Td>
      <Td num>
        <Saldofelt konto={konto} rad={rad} ugyldig={ugyldig} />
      </Td>
      <Td>{rad.andel === null ? <Muted>–</Muted> : <ShareBar share={rad.andel} />}</Td>
    </Tr>
  );
}
