// Feltene som ikke kunne leses, sendes tilbake til skjemaet i adressen
// («?ugyldig=dato,antall»). Alle skjemaer bruker dette paret.

/** Søkeparameteren for de ugyldige feltene, uten «?» eller «&». */
export function ugyldigeParam(felt: readonly string[]): string {
  return new URLSearchParams({ ugyldig: felt.join(",") }).toString();
}

/** De ugyldige feltene fra søkeparameteren «ugyldig». */
export function lesUgyldige(verdi: string | string[] | undefined): Set<string> {
  const tekst = Array.isArray(verdi) ? verdi.join(",") : (verdi ?? "");
  return new Set(tekst.split(",").filter(Boolean));
}
