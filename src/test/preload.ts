// Kjøres før alle tester (bunfig.toml).
import { mock } from "bun:test";
import { join } from "node:path";
import { aktivTestdb } from "./testdb";

// server-only kaster utenfor Next. Under bun test er det trygt å la det være tomt.
mock.module("server-only", () => ({}));

// src/db bruker db() fra index.ts (neon-http). I tester gir den PGlite-databasen fra brukTestdb().
mock.module(join(import.meta.dir, "../db/index.ts"), () => ({
  db: aktivTestdb,
  checkDatabase: async () => "ok" as const,
}));
