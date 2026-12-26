# Fallgruver

Kjente feller i dette repoet, med løsningen.

- **`server-only` kaster under `bun test`.** Rene moduler (`src/domain`, `src/ui`, `src/lib`) importerer aldri `@/db` eller `@/auth/session`. Tester mot `src/db` bruker testdatabasen (siste punkt).
- **neon-http har ingen transaksjoner.** Bruk `db().batch([...])` eller upserts som tåler å kjøres på nytt.
- **drizzle-kit løser ikke `@/`-aliaset.** `src/db/schema.ts` og det den importerer, bruker relative stier.
- **Cron-ruter må være åpne.** Legg stien under `CRON_PATH` i `src/auth/access.ts`, og la ruten selv sjekke `CRON_SECRET` (se `src/auth/cron.ts`).
- **Cache Components er av.** Skriv ikke `"use cache"`, `cacheLife` eller `cacheTag`.
- **Preview-deployer kan ikke logge inn.** Auth-variablene og OAuth-callbackene finnes bare for produksjon. Test innlogget lokalt eller i produksjon.
- **`vercel env pull` gir ikke Secret-verdier.** De kommer tomme ut. Hent dem fra eieren eller sett dem lokalt selv.
- **Kjør cron manuelt** på Vercel: Settings → Cron Jobs → Run.
- **Ny worktree uten `node_modules`.** SessionStart-hooken i `.claude/settings.json` kjører `bun install`. Mangler de likevel: `bun install --frozen-lockfile`.
- **Test mot databasen med PGlite.** `brukTestdb()` fra `src/test/testdb.ts` gir en tom Postgres i minnet med alle migreringene, og `db()` i `src/db` bruker den (se `src/db/db.test.ts`).
