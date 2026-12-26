import "server-only";
import { sql } from "drizzle-orm";
import { lesMaalnokkel, maalnokkel, type Kildestatus } from "@/domain/kurshenting";
import { db } from ".";
import { kildestatus } from "./schema";

/** Siste henting per mål. Rader med en nøkkel som ikke lenger kan leses, hoppes over. */
export async function hentKildestatuser(): Promise<Kildestatus[]> {
  const rader = await db().select().from(kildestatus);
  return rader.flatMap((r) => {
    const maal = lesMaalnokkel(r.maal);
    return maal ? [{ maal, kilde: r.kilde, lenke: r.lenke, melding: r.melding }] : [];
  });
}

/** Lagrer utfallet av en kjøring. Én rad per mål, så den siste kjøringen gjelder. */
export async function lagreKildestatuser(statuser: readonly Kildestatus[]): Promise<void> {
  if (statuser.length === 0) return;
  await db()
    .insert(kildestatus)
    .values(statuser.map((s) => ({ maal: maalnokkel(s.maal), kilde: s.kilde, lenke: s.lenke, melding: s.melding })))
    .onConflictDoUpdate({
      target: kildestatus.maal,
      set: {
        kilde: sql`excluded.kilde`,
        lenke: sql`excluded.lenke`,
        melding: sql`excluded.melding`,
        oppdatert: sql`now()`,
      },
    });
}
