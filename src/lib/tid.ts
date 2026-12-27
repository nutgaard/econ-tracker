import { maanedFor, type Maaned } from "@/domain/maaned";

/** Datoen i Norge for et tidspunkt, «ÅÅÅÅ-MM-DD». */
export function datoFor(tidspunkt: Date): string {
  return tidspunkt.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}

/** Dagens dato i Norge, «ÅÅÅÅ-MM-DD». */
export function iDag(): string {
  return datoFor(new Date());
}

export function denneMaaneden(): Maaned {
  return maanedFor(iDag());
}
