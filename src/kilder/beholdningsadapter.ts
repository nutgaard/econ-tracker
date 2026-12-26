/**
 * Felles kontrakt for adaptere som henter en beholdning (f.eks. antall BTC) for
 * en konto. Beholdningen gjelder når den hentes. En adapter kaster når kilden
 * ikke kan brukes, og det blir da et hull som kan fylles manuelt.
 */
export interface Beholdningsadapter {
  /** Kort navn til logg og feilmeldinger. */
  readonly navn: string;
  /** Lenke til kilden, så et hull kan vise hvor beholdningen finnes. */
  readonly lenke: string;
  hent(): Promise<number>;
}
