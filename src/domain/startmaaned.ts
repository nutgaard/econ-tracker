import type { Maaned } from "./maaned";

/**
 * Første måned en konto skal ha saldo: den tidligste av måneden den ble
 * opprettet og måneden den fikk første saldo. En konto som er importert eller
 * ført bakover i tid, gjelder da fra første saldo, og en ny konto uten saldo
 * mangler fra måneden den ble opprettet. Måneder før dette regnes ikke som hull.
 */
export function startmaaned(opprettet: Maaned, forsteSaldo: Maaned | null): Maaned {
  return forsteSaldo !== null && forsteSaldo < opprettet ? forsteSaldo : opprettet;
}
