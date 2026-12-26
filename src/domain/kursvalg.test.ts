import { describe, expect, test } from "bun:test";
import type { Kilde } from "./konto";
import { sisteKurs } from "./kursvalg";

const kurs = (dato: string, kilde: Kilde, verdi: number) => ({ dato, kilde, verdi });

describe("sisteKurs: manuell overstyring", () => {
  test("en manuell kurs på siste virkedag, slik guiden fører den, går foran en hentet samme dag", () => {
    const kurser = [kurs("2026-03-31", "hentet", 100), kurs("2026-03-31", "manuell", 105), kurs("2026-03-30", "hentet", 99)];
    expect(sisteKurs(kurser, "2026-03-31")?.verdi).toBe(105);
  });

  test("en hentet kurs som kommer etterpå for samme dag, skriver ikke over den manuelle", () => {
    const kurser = [kurs("2026-03-31", "manuell", 105), kurs("2026-03-31", "hentet", 100)];
    expect(sisteKurs(kurser, "2026-03-31")?.verdi).toBe(105);
  });

  test("en manuell kurs gjelder datoen den er ført for, så en nyere hentet kurs går foran den", () => {
    // Bevisst: en kurs er en observasjon for én dag. En manuell kurs for 27. mars
    // retter den dagen, men en hentet kurs for 30. mars er nyere og gjelder.
    const kurser = [kurs("2026-03-27", "manuell", 105), kurs("2026-03-30", "hentet", 100)];
    expect(sisteKurs(kurser, "2026-03-31")?.verdi).toBe(100);
  });

  test("kurser etter datoen brukes ikke", () => {
    const kurser = [kurs("2026-03-31", "manuell", 105), kurs("2026-04-01", "hentet", 100)];
    expect(sisteKurs(kurser, "2026-03-31")?.verdi).toBe(105);
  });
});
