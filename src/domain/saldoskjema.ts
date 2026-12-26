import { lesBelop } from "./belop";
import type { Kilde } from "./konto";

export type Saldoendring =
  /** Overstyrt: en hentet eller utregnet saldo rettet for hånd. Utkastet rører den ikke. */
  | { kontoId: number; type: "lagre"; belop: number; kilde: Kilde; overstyrt?: boolean }
  | { kontoId: number; type: "fjern" };

/** Feltnavnet for en saldo i alle skjemaer, f.eks. «saldo:4». */
export const saldofeltnavn = (kontoId: number) => `saldo:${kontoId}`;

/** Kontoen et saldofelt gjelder, eller null om feltet ikke er et saldofelt. */
export function lesSaldofeltnavn(navn: string): number | null {
  const treff = /^saldo:([1-9]\d*)$/.exec(navn);
  return treff ? Number(treff[1]) : null;
}

export type LestSaldoskjema = { type: "ok"; endringer: Saldoendring[] } | { type: "feil"; ugyldige: string[] };

/**
 * Leser saldoskjemaet for en måned. Et utfylt felt blir en manuell saldo. Et
 * tomt felt fjerner en saldo du har ført eller overstyrt (`forte`), så den kan
 * angres. For andre kontoer betyr et tomt felt «ingen endring», så en hentet
 * eller utregnet saldo aldri forsvinner fordi feltet står tomt.
 */
export function lesSaldoskjema(
  felt: readonly (readonly [string, string])[],
  forte: ReadonlySet<number>,
): LestSaldoskjema {
  const lest = felt.flatMap(([navn, tekst]) => {
    const kontoId = lesSaldofeltnavn(navn);
    return kontoId === null ? [] : [{ kontoId, navn, belop: lesBelop(tekst) }];
  });
  const ugyldige = lest.filter((l) => l.belop.type === "ugyldig").map((l) => l.navn);
  if (ugyldige.length > 0) return { type: "feil", ugyldige };
  return {
    type: "ok",
    endringer: lest.flatMap(({ kontoId, belop }): Saldoendring[] => {
      if (belop.type === "belop") return [{ kontoId, type: "lagre", belop: belop.belop, kilde: "manuell" }];
      return forte.has(kontoId) ? [{ kontoId, type: "fjern" }] : [];
    }),
  };
}
