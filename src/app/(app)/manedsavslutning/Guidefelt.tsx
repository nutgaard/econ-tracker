import type { Hullkilde } from "@/domain/utkast";
import { ButtonLink } from "@/ui/ButtonLink";
import { Field } from "@/ui/Field";
import { formatBelopForFelt } from "@/ui/format";
import { Input } from "@/ui/Input";
import { InputRow } from "@/ui/InputRow";
import { ReuseButton } from "@/ui/ReuseButton";

type Props = {
  navn: string;
  label: string;
  placeholder: string;
  /** Verdien «Gjenbruk» fyller inn, og hvordan den vises på knappen. */
  gjenbruk: { verdi: number; tekst: string } | null;
  /** Kilden som feilet. Gir advarsel og lenke til kilden. */
  kilde?: Hullkilde | null;
  ugyldig: boolean;
};

/** Et hull i guiden: feltet, «Gjenbruk» og lenke til kilden når hentingen feilet. */
export function Guidefelt({ navn, label, placeholder, gjenbruk, kilde = null, ugyldig }: Props) {
  const feilet = kilde?.melding != null;
  const id = `felt-${navn.replace(":", "-")}`;
  return (
    <Field label={feilet ? `! ${label}: henting feilet` : label} invalid={feilet || ugyldig}>
      <InputRow>
        <Input id={id} name={navn} placeholder={placeholder} amount invalid={feilet || ugyldig} />
        {gjenbruk && (
          <ReuseButton target={id} value={formatBelopForFelt(gjenbruk.verdi)}>
            Gjenbruk {gjenbruk.tekst}
          </ReuseButton>
        )}
        {kilde && (
          <ButtonLink href={kilde.lenke} variant="ghost" external>
            Åpne kilden ↗
          </ButtonLink>
        )}
      </InputRow>
    </Field>
  );
}
