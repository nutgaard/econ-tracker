import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL mangler");
  return url;
}

/** Databasetilkoblingen. Lages ved bruk, så bygget ikke trenger DATABASE_URL. */
export const db = () => drizzle(neon(databaseUrl()), { schema });

/** Sjekker at databasen svarer. */
export async function checkDatabase(): Promise<"ok" | "unavailable"> {
  try {
    await db().execute(sql`select 1`);
    return "ok";
  } catch {
    return "unavailable";
  }
}
