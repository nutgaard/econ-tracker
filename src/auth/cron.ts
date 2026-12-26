import { createHash, timingSafeEqual } from "node:crypto";

/** Vercel krever minst 16 tegn i CRON_SECRET. Kortere hemmeligheter godtas ikke. */
const MINSTE_LENGDE = 16;

const hash = (tekst: string) => createHash("sha256").update(tekst).digest();

/**
 * Om forespørselen kommer fra Vercel Cron: `Authorization: Bearer <CRON_SECRET>`.
 * Uten (gyldig) hemmelighet avvises alt. Sammenligningen tar like lang tid
 * uansett hvor mye som stemmer.
 */
export function erGyldigCronkall(authorization: string | null, hemmelighet: string | undefined): boolean {
  if (!hemmelighet || hemmelighet.length < MINSTE_LENGDE || !authorization) return false;
  return timingSafeEqual(hash(authorization), hash(`Bearer ${hemmelighet}`));
}
