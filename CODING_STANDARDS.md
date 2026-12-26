# Kodestandarder for review

Skjønnsspørsmål som lint ikke fanger, og som ofte går på tvers av filer. Det lint sjekker (`bun run lint`), gjentas ikke her. Se også «Kodestil» i `AGENTS.md`.

- **Én kilde til avledet tilstand.** Det som kan regnes ut, lagres eller beregnes ett sted og leses derfra. Eksempel: en kontos kilde følger av kontotypen via `kildeFor`, og lagres ikke i en egen kolonne. Se etter en ny kolonne, prop eller variabel som speiler noe som allerede kan avledes.
- **Ett navneskjema per skjemabegrep.** Samme begrep har samme feltnavn i alle skjemaer, laget av én funksjon (som `saldofeltnavn` → `saldo:<kontoId>`). Se etter feltnavn bygd for hånd eller et nytt skjema for et begrep som allerede har ett.
- **Delte lastere.** Data som flere sider trenger, hentes av én funksjon i `src/db` (som `hentKontoerForUtregning`), ikke av spørringer kopiert inn i hver side eller action.
- **Små komponenter framfor mange props.** En komponent som vokser med flagg og valgfrie props, deles opp og settes sammen. Stil og varianter hører hjemme i designsystemets komponenter.
- **IO i kanten, rent domene.** Ny logikk i en side, action, cron-rute eller `src/db`-modul flyttes til en ren funksjon i `src/domain` med enhetstester. IO-laget henter, kaller og lagrer.
