export type Fondsverdi = { nettoinnskudd: number; naaverdi: number | null };

/** Bredder som andel (0–1) av den lengste stolpen. */
export type Fondsstolpe = { innskudd: number; avkastning: number; tap: number };

const TOM: Fondsstolpe = { innskudd: 0, avkastning: 0, tap: 0 };

/** Delene av stolpen i kroner: nettoinnskudd, pluss avkastning eller minus tap. */
function deler({ nettoinnskudd, naaverdi }: Fondsverdi): Fondsstolpe {
  const innskudd = Math.max(nettoinnskudd, 0);
  if (naaverdi === null) return { ...TOM, innskudd };
  if (naaverdi >= innskudd) return { ...TOM, innskudd, avkastning: naaverdi - innskudd };
  return { ...TOM, innskudd: naaverdi, tap: innskudd - naaverdi };
}

/**
 * Stablede stolper for fondsvisningen: nettoinnskudd og avkastning side om side,
 * med bredde relativt til det største fondet. Et tap vises etter nåverdien.
 */
export function fondsstolper(fond: readonly Fondsverdi[]): Fondsstolpe[] {
  const alle = fond.map(deler);
  const maks = Math.max(0, ...alle.map((d) => d.innskudd + d.avkastning + d.tap));
  if (maks === 0) return alle.map(() => TOM);
  return alle.map((d) => ({ innskudd: d.innskudd / maks, avkastning: d.avkastning / maks, tap: d.tap / maks }));
}
