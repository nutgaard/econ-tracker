import { lesBelop } from "./belop";
import type { Kilde } from "./konto";

export type Saldoendring =
  /** Overstyrt: en hentet eller utregnet saldo rettet for hånd. Utkastet rører den ikke. */
  | { kontoId: number; type: "lagre"; belop: number; kilde: Kilde; overstyrt?: boolean }
  | { kontoId: number; type: "fjern" };

export type Saldofelt = { kontoId: number; tekst: string };

export type LestSaldoskjema = { type: "ok"; endringer: Saldoendring[] } | { type: "feil"; ugyldige: number[] };

/**
 * Gjør feltene i saldoskjemaet for en måned om til endringer. Et tomt felt
 * fjerner saldoen, så en ført saldo kan angres. Alle saldoer herfra er manuelle.
 */
export function lesSaldoskjema(felt: readonly Saldofelt[]): LestSaldoskjema {
  const lest = felt.map((f) => ({ kontoId: f.kontoId, belop: lesBelop(f.tekst) }));
  const ugyldige = lest.filter((l) => l.belop.type === "ugyldig").map((l) => l.kontoId);
  if (ugyldige.length > 0) return { type: "feil", ugyldige };
  return {
    type: "ok",
    endringer: lest.map(({ kontoId, belop }): Saldoendring =>
      belop.type === "belop" ? { kontoId, type: "lagre", belop: belop.belop, kilde: "manuell" } : { kontoId, type: "fjern" },
    ),
  };
}
