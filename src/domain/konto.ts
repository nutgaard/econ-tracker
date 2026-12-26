/** Kategoriene en konto kan ha. Rekkefølgen er rekkefølgen de vises i. */
export const KATEGORIER = ["bankinnskudd", "finansielle_investeringer", "bolig", "losore", "gjeld"] as const;
export type Kategori = (typeof KATEGORIER)[number];

export const KATEGORINAVN: Record<Kategori, string> = {
  bankinnskudd: "Bankinnskudd",
  finansielle_investeringer: "Finansielle investeringer",
  bolig: "Bolig",
  losore: "Løsøre",
  gjeld: "Gjeld",
};

/** Hvor en saldo kommer fra (ADR 0001). */
export const KILDER = ["hentet", "utregnet", "manuell"] as const;
export type Kilde = (typeof KILDER)[number];

export const KILDENAVN: Record<Kilde, string> = {
  hentet: "Hentet",
  utregnet: "Utregnet",
  manuell: "Manuell",
};

export function erGjeld(kategori: Kategori): boolean {
  return kategori === "gjeld";
}

export function erKategori(verdi: unknown): verdi is Kategori {
  return KATEGORIER.includes(verdi as Kategori);
}
