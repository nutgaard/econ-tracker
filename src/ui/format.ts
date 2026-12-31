const SMAL_MELLOMROM = " ";

/** Smalt mellomrom som tusenskille og ekte minustegn. */
function medTypografi(tall: string): string {
  return tall.replace(/[\s ]/g, SMAL_MELLOMROM).replace("-", "−");
}

// «negative»: null, også -0 og beløp som rundes til null, vises uten minustegn.
const kroner = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0, signDisplay: "negative" });
const prosent = new Intl.NumberFormat("nb-NO", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const maanedsnavn = new Intl.DateTimeFormat("nb-NO", { month: "short", year: "numeric", timeZone: "UTC" });

/** Hele kroner med smalt mellomrom som tusenskille og ekte minustegn. */
export function formatKroner(verdi: number): string {
  return medTypografi(kroner.format(verdi));
}

const kronerOgOre = new Intl.NumberFormat("nb-NO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "negative",
});

/** Kroner og øre, f.eks. for en transaksjon: «−1 234,50». */
export function formatKronerOgOre(verdi: number): string {
  return medTypografi(kronerOgOre.format(verdi));
}

export function formatProsent(andel: number): string {
  return prosent.format(andel).replace(/[\s ]/g, SMAL_MELLOMROM);
}

/** «2025-03» → «mar. 2025». */
export function formatMaaned(maaned: string): string {
  return maanedsnavn.format(new Date(`${maaned}-01T00:00:00Z`));
}

/** Beløp slik det står i et skjemafelt: uten tusenskille, med desimalkomma. */
export function formatBelopForFelt(verdi: number): string {
  return String(verdi).replace(".", ",");
}

/** Endring i hele kroner med fortegn: «+3 200», «−9 800» og «0». */
export function formatEndring(verdi: number): string {
  const rundet = Math.round(verdi) || 0;
  return rundet > 0 ? `+${formatKroner(rundet)}` : formatKroner(rundet);
}

const desimaltall = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 6 });

/** Antall fondsandeler eller en andelskurs, med de desimalene tallet har. */
export function formatDesimaltall(verdi: number): string {
  return medTypografi(desimaltall.format(verdi));
}
