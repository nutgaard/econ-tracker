/** Datointervall en henting gjelder, begge ender med («ÅÅÅÅ-MM-DD»). */
export type Periode = { fra: string; til: string };

/** En kurs slik kilden oppgir den, uten verdipapir eller indeks. */
export type Kurspunkt = { dato: string; verdi: number };

/** `fetch` sendes inn, så adapterne kan testes uten nettverk. */
export type Henter = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Felles kontrakt for alle kildeadaptere som henter kurser. En adapter kaster
 * når kilden ikke kan brukes. Det blir da et hull som kan fylles manuelt.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- adapterkontrakt
export interface Kursadapter {
  /** Kort navn til logg og feilmeldinger. */
  readonly navn: string;
  /** Lenke til kilden, så et hull kan vise hvor kursen finnes. */
  readonly lenke: string;
  hent(periode: Periode): Promise<Kurspunkt[]>;
}

/** Henter og kaster med statuskoden når svaret ikke er OK. */
export async function hentTekst(henter: Henter, url: string, init?: RequestInit): Promise<string> {
  const svar = await henter(url, init);
  if (!svar.ok) throw new Error(`Kilden svarte ${svar.status}`);
  return svar.text();
}
