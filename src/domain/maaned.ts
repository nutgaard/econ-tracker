/** Måned på formen «ÅÅÅÅ-MM». Sorteres riktig som tekst. */
export type Maaned = string;

const MAANED = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function erMaaned(verdi: string): verdi is Maaned {
  return MAANED.test(verdi);
}

export function nesteMaaned(maaned: Maaned): Maaned {
  const [aar, mnd] = maaned.split("-").map(Number);
  return mnd === 12 ? `${aar + 1}-01` : `${aar}-${String(mnd + 1).padStart(2, "0")}`;
}

/** Alle måneder fra og med `fra` til og med `til`, i stigende rekkefølge. */
export function maanederMellom(fra: Maaned, til: Maaned): Maaned[] {
  if (fra > til) return [];
  return [fra, ...maanederMellom(nesteMaaned(fra), til)];
}

/** Måneden en dato («ÅÅÅÅ-MM-DD») hører til. */
export function maanedFor(dato: string): Maaned {
  return dato.slice(0, 7);
}

export function forrigeMaaned(maaned: Maaned): Maaned {
  const [aar, mnd] = maaned.split("-").map(Number);
  return mnd === 1 ? `${aar - 1}-12` : `${aar}-${String(mnd - 1).padStart(2, "0")}`;
}
