import { beskrivHull, type Hull } from "@/domain/utkast";
import { Muted } from "@/ui/Muted";
import { TextLink } from "@/ui/TextLink";

type Props = { hull: Hull };

/** Hva utkastet mangler for kontoen, med lenke til datakilden når hentingen feilet. */
export function Hullhint({ hull }: Props) {
  const datakilde = "kilde" in hull ? hull.kilde : null;
  return (
    <Muted small>
      {beskrivHull(hull)}
      {datakilde && (
        <>
          {" · "}
          <TextLink href={datakilde.lenke}>{datakilde.navn}</TextLink>
        </>
      )}
    </Muted>
  );
}
