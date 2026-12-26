# econ-tracker

Generisk tracker for personlig formuesutvikling. Repoet er offentlig: bruk aldri ekte beløp eller personlige økonomidetaljer i kode, tester, issues eller dokumentasjon, bare generiske eksempler.

## Agent skills

### Issue tracker

Issues og specs ligger som GitHub-issues i `nutgaard/econ-tracker`, og håndteres med `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Standardetikettene: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` og `docs/adr/` i roten av repoet. See `docs/agents/domain.md`.

### Fallgruver

Før du tester, rører databasen, cron, auth eller deploy: `docs/agents/fallgruver.md`.

## Visuell profil

UI følger profilen «Terminal»: mørk flate, monospace for tall og overskrifter, tett oppsett, turkis aksentfarge, tynne kantlinjer og ingen skygger. Referansen er `design/visual-profile-terminal.html`; hent farger, typografi, avstander og komponentstil derfra. Grafer bruker de mørke trinnene i den validerte kategoriske paletten som står i filen.

## Kodestil

- **Rene funksjoner, tilstandsmaskiner og deklarativ kode.** Domenelogikk (utregninger, utkast til månedsavslutning, guidens steg) skrives som rene funksjoner eller tilstandsmaskiner i `src/domain`, og IO (database, nettverk, cron) holdes i et tynt lag rundt, så logikken dekkes av enkle enhetstester.
- **Komponentkomposisjon og et app-spesifikt designsystem.** Små komponenter som settes sammen, med destrukturerte props: `function Knapp({ variant }: Props)`. Stil hører hjemme i designsystemets komponenter og tokens (se «Visuell profil»). Samme knapp lages aldri to ganger: finnes det ikke en komponent for det du trenger, lag den.
- **Stil skrives i CSS-moduler** (`Komponent.module.css` ved siden av komponenten), og flere klasser settes sammen med `clsx`: `clsx(styles.button, styles[variant], block && styles.block)`.
- **`interface` bare for genuine kontrakter** som flere implementasjoner oppfyller (som kildeadapterne), merket med `// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- adapterkontrakt`.

Ved review: se `CODING_STANDARDS.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
