import { maanedFor, type Maaned } from "@/domain/maaned";

/** Dagens dato i Norge, «ÅÅÅÅ-MM-DD». */
export function iDag(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}

export function denneMaaneden(): Maaned {
  return maanedFor(iDag());
}
