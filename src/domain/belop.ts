export type LestBelop = { type: "belop"; belop: number } | { type: "tom" } | { type: "ugyldig" };

const TALL = /^-?\d+(\.\d+)?$/;

/** Leser et beløp slik det skrives på norsk: mellomrom som tusenskille og komma som desimaltegn. */
export function lesBelop(tekst: string): LestBelop {
  const vasket = tekst.replace(/[\s  ]/g, "").replace("−", "-").replace(",", ".");
  if (vasket === "") return { type: "tom" };
  return TALL.test(vasket) ? { type: "belop", belop: Number(vasket) } : { type: "ugyldig" };
}
