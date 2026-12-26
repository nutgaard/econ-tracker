import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Skattegrunnlag } from "@/domain/skatt";
import { db } from ".";
import { formuesverdi, verdsettelsesrabatt } from "./schema";

export async function hentSkattegrunnlag(): Promise<Skattegrunnlag> {
  const [verdsettelsesrabatter, formuesverdier] = await Promise.all([
    db()
      .select({ aar: verdsettelsesrabatt.aar, eiendelstype: verdsettelsesrabatt.eiendelstype, sats: verdsettelsesrabatt.sats })
      .from(verdsettelsesrabatt)
      .orderBy(desc(verdsettelsesrabatt.aar), asc(verdsettelsesrabatt.eiendelstype)),
    db()
      .select({ kontoId: formuesverdi.kontoId, aar: formuesverdi.aar, verdi: formuesverdi.verdi })
      .from(formuesverdi)
      .orderBy(desc(formuesverdi.aar)),
  ]);
  return { verdsettelsesrabatter, formuesverdier };
}

export async function lagreVerdsettelsesrabatt(aar: number, eiendelstype: string, sats: number): Promise<void> {
  await db()
    .insert(verdsettelsesrabatt)
    .values({ aar, eiendelstype, sats })
    .onConflictDoUpdate({
      target: [verdsettelsesrabatt.aar, verdsettelsesrabatt.eiendelstype],
      set: { sats: sql`excluded.sats` },
    });
}

export async function fjernVerdsettelsesrabatt(aar: number, eiendelstype: string): Promise<void> {
  await db()
    .delete(verdsettelsesrabatt)
    .where(and(eq(verdsettelsesrabatt.aar, aar), eq(verdsettelsesrabatt.eiendelstype, eiendelstype)));
}

export async function lagreFormuesverdi(kontoId: number, aar: number, verdi: number): Promise<void> {
  await db()
    .insert(formuesverdi)
    .values({ kontoId, aar, verdi })
    .onConflictDoUpdate({ target: [formuesverdi.kontoId, formuesverdi.aar], set: { verdi: sql`excluded.verdi` } });
}

export async function fjernFormuesverdi(kontoId: number, aar: number): Promise<void> {
  await db().delete(formuesverdi).where(and(eq(formuesverdi.kontoId, kontoId), eq(formuesverdi.aar, aar)));
}
