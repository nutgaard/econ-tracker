# econ-tracker

Generisk tracker for personlig formuesutvikling. Repoet er offentlig: bruk aldri ekte beløp eller personlige økonomidetaljer i kode, tester, issues eller dokumentasjon, bare generiske eksempler.

## Agent skills

### Issue tracker

Issues og specs ligger som GitHub-issues i `nutgaard/econ-tracker`, og håndteres med `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Standardetikettene: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` og `docs/adr/` i roten av repoet. See `docs/agents/domain.md`.

## Visuell profil

UI følger profilen «Terminal»: mørk flate, monospace for tall og overskrifter, tett oppsett, turkis aksentfarge, tynne kantlinjer og ingen skygger. Referansen er `design/visual-profile-terminal.html`; hent farger, typografi, avstander og komponentstil derfra. Grafer bruker de mørke trinnene i den validerte kategoriske paletten som står i filen.

## Kodestil

- **Rene funksjoner, tilstandsmaskiner og deklarativ kode** foretrekkes framfor imperativ kode. Domenelogikk (utregninger, utkast til månedsavslutning, guidens steg) skrives som rene funksjoner eller tilstandsmaskiner, og IO (database, nettverk, cron) holdes i et tynt lag rundt. Målet er at logikken kan dekkes av enkle enhetstester, ikke at koden skal se ut som Haskell.
- **Komponentkomposisjon og et app-spesifikt designsystem.** Lag små komponenter som settes sammen, ikke store komponenter med mange props. Stil hører hjemme i designsystemets komponenter og tokens (se «Visuell profil»), ikke som tilfeldige stiler spredt i koden. Samme knapp lages aldri to ganger: finnes det ikke en komponent for det du trenger, lag den.
- **React-komponenter** skrives som funksjonsdeklarasjoner med destrukturerte props:
  ```tsx
  type Props = { propA: string; propB: number };

  function MyComponent({ propA, propB }: Props) { ... }
  ```
- **`type` framfor `interface`.** Bruk `type Props`, aldri `interface Props`. Bruk `interface` bare for genuine grensesnitt, f.eks. en kontrakt som flere implementasjoner oppfyller (som kildeadapterne).
