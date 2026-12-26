/** Hvilken vei en serie bør gå for at formuen skal bli bedre. */
export type GodRetning = "opp" | "ned";

/** Rett linje y = konstantledd + stigning · månedsindeks, der indeksen er månedens plass på tidsaksen. */
export type Trend = {
  /** Gjennomsnittlig endring per kalendermåned, i kroner. */
  stigning: number;
  konstantledd: number;
};

/**
 * Trenden for en serie: minste kvadraters rette linje over månedene fra og med `fra`.
 * Hull (null) hoppes over, men månedene beholder plassen sin på tidsaksen.
 * Under 3 punkter gir ingen trend: for få målinger til at tallet betyr noe.
 */
export function trend(verdier: readonly (number | null)[], fra = 0): Trend | null {
  const punkter = verdier.flatMap((y, x) => (x >= fra && y !== null ? [{ x, y }] : []));
  if (punkter.length < 3) return null;
  const snitt = (f: (p: { x: number; y: number }) => number) => punkter.reduce((s, p) => s + f(p), 0) / punkter.length;
  const mx = snitt((p) => p.x);
  const my = snitt((p) => p.y);
  const stigning = snitt((p) => (p.x - mx) * (p.y - my)) / snitt((p) => (p.x - mx) ** 2);
  return { stigning, konstantledd: my - stigning * mx };
}
