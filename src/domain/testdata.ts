// Testdata som deles av flere testfiler. Brukes ikke av appen.
import type { Kategori } from "./konto";
import type { KontoForUtregning } from "./utregning";

/** En åpen, manuell konto som gjelder fra første stund, med det testen trenger i tillegg. */
export const kontoFor = (
  id: number,
  kategori: Kategori = "bankinnskudd",
  ekstra: Partial<KontoForUtregning> = {},
): KontoForUtregning => ({
  id,
  kategori,
  avsluttet: null,
  fraMaaned: null,
  pantIBolig: false,
  eiendelstype: null,
  kontotype: "manuell",
  ...ekstra,
});
