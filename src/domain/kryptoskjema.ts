import { dato, id, lesFelt, tall, type Lest } from "./fondsskjema";
import type { Indekskurs } from "./indekskurs";
import type { Kryptobeholdning } from "./krypto";

type Beholdningsfelt = "kontoId" | "dato" | "antall";

/** Leser skjemaet for en beholdning som føres for hånd, f.eks. når Coinbase ikke svarer. */
export function lesKryptobeholdning(
  felt: Record<Beholdningsfelt, string>,
): Lest<Kryptobeholdning, Beholdningsfelt> {
  const lest = lesFelt<Beholdningsfelt>({ kontoId: id, dato, antall: tall((n) => n >= 0) }, felt);
  return lest.type === "ok"
    ? { type: "ok", verdi: { ...(lest.verdi as Omit<Kryptobeholdning, "kilde">), kilde: "manuell" } }
    : lest;
}

type Kursfelt = "dato" | "verdi";

/** Leser skjemaet for en BTC/NOK-kurs som føres for hånd. */
export function lesBtcKurs(felt: Record<Kursfelt, string>): Lest<Indekskurs, Kursfelt> {
  const lest = lesFelt<Kursfelt>({ dato, verdi: tall((n) => n > 0) }, felt);
  return lest.type === "ok"
    ? { type: "ok", verdi: { indeks: "btc-nok", ...(lest.verdi as { dato: string; verdi: number }), kilde: "manuell" } }
    : lest;
}
