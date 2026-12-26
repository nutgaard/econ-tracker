const SMAL_MELLOMROM = " ";

const kroner = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 });
const prosent = new Intl.NumberFormat("nb-NO", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const maanedsnavn = new Intl.DateTimeFormat("nb-NO", { month: "short", year: "numeric", timeZone: "UTC" });

/** Hele kroner med smalt mellomrom som tusenskille og ekte minustegn. */
export function formatKroner(verdi: number): string {
  return kroner.format(verdi).replace(/[\s ]/g, SMAL_MELLOMROM).replace("-", "−");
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
