# Oppsett

## Lokalt

```sh
bun install
cp .env.example .env.local   # fyll inn verdiene
bun run db:migrate           # kjører migreringene mot DATABASE_URL
bun run dev
```

| Kommando | Hva den gjør |
| --- | --- |
| `bun run test` | enhetstester (`bun test`) |
| `bun run typecheck` | genererer rutetyper og kjører `tsc` |
| `bun run lint` | ESLint |
| `bun run db:generate` | lager en ny migrering fra `src/db/schema.ts` |
| `bun run db:migrate` | kjører migreringene i `drizzle/` |

CI (`.github/workflows/ci.yml`) kjører lint, typesjekk, tester og bygg på hver push og pull request.

## Produksjon (Vercel + Neon)

1. Importer repoet som et prosjekt på Vercel. `vercel.json` setter byggkommandoen til `bun run build:vercel`, som kjører databasemigreringene før `next build`.
2. Legg til Neon-integrasjonen fra Vercel Marketplace og koble den til prosjektet. Den setter `DATABASE_URL`. Slå på egne databasegrener for forhåndsvisninger (preview branches), ellers kjører en forhåndsvisning migreringene mot produksjonsdatabasen.
3. Lag en OAuth-app på GitHub (Settings → Developer settings → OAuth Apps) med callback-URL `https://<domene>/api/auth/callback/github`.
4. Lag en OAuth-klient i Google Cloud Console (type «Web application») med redirect-URI `https://<domene>/api/auth/callback/google`.
5. Sett miljøvariablene på Vercel: `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAILS` og `CRON_SECRET` (minst 16 tegn, f.eks. `openssl rand -hex 32`). `EIENDOM_NORGE_URL`, `EIENDOM_NORGE_TOKEN`, `COINBASE_KEY_NAME` og `COINBASE_KEY_SECRET` er valgfrie (se «Daglig kursinnhenting»).
6. Deploy. Byggloggen skal vise «Migreringene er kjørt». Migreringene kjøres før `next build`, så et bygg som feiler kan etterlate databasen et steg foran koden: migreringer må derfor være bakoverkompatible.
7. Logg inn, og sjekk at oversikten viser «Database: Tilkoblet».

## Tilgang

- Bare verifiserte e-postadresser i `ALLOWED_EMAILS` slipper inn. GitHub-adressen sjekkes mot GitHubs liste over verifiserte adresser.
- Hvitelisten sjekkes også på hver forespørsel, så en adresse som fjernes mister tilgangen så snart den nye miljøvariabelen er ute (på Vercel: etter ny deploy). Ellers varer en økt i 30 dager.
- `src/proxy.ts` sender uinnloggede til `/login` (sider) eller svarer 401 (API-ruter). Sider og API-ruter sjekker i tillegg selv.

## Daglig kursinnhenting

`vercel.json` setter opp en Vercel Cron-jobb som kaller `GET /api/cron/daily` én gang om dagen (05:00 UTC, når som helst innen timen på Hobby). Den kjører bare på produksjonsdeployen.

- Ruten er åpen i `src/proxy.ts`, men sjekker selv `Authorization: Bearer $CRON_SECRET`. Uten `CRON_SECRET` avvises alle kall.
- Hver kjøring henter de siste 14 dagene og lagrer med upsert, så forsinkede andelskurser og kjøringer som hoppes over tas igjen. En kilde som feiler logges og stopper ikke de andre. Svaret lister feilene.
- Kilder: andelskurser fra Euronext (CSV, identifikatoren på verdipapiret må være Euronext-tickeren `ISIN.SYMBOL-WOMF`, som står i URL-en til fondssiden på live.euronext.com), BTC/NOK fra Coinbases offentlige spotpris og boligprisindeksen fra `EIENDOM_NORGE_URL`. Eiendom Norge har ikke noe stabilt, offentlig API, så uten den variabelen blir indeksen et hull som føres manuelt på `/bolig`.
- En manuell kurs går alltid foran en hentet kurs samme dag (eller samme måned for boligprisindeksen).
- Kryptobeholdning: for kryptokontoer med kilden «Coinbase» henter jobben BTC-beholdningen (tilgjengelig + holdt på alle BTC-kontoer i `GET /api/v3/brokerage/accounts`) og lagrer den med dagens dato og kilden «hentet». Saldoen på kryptokontoen regnes ut som beholdning × BTC/NOK på siste virkedag i måneden. Hvis Coinbase ikke svarer, føres beholdningen (og eventuelt BTC/NOK) på `/krypto`.
- Coinbase-nøkkel: lag en «Secret API key» på portal.cdp.coinbase.com med signaturalgoritmen **ECDSA** (Ed25519 støttes ikke av Coinbase App-API-et) og bare «View»-tilgang. Sett `COINBASE_KEY_NAME` (`organizations/{org_id}/apiKeys/{key_id}`) og `COINBASE_KEY_SECRET` (PEM-nøkkelen, med linjeskift som `\n` om nødvendig). Hver forespørsel signeres med en ny JWT (ES256, gyldig i to minutter). Wallets utenfor Coinbase-kontoen er ikke med, så sjekk beløpet mot appen første gang.
- Utkast til månedsavslutning: etter hentingen lager jobben utkastet for forrige måned på nytt, med kursene fra siste virkedag (norske helligdager, julaften og nyttårsaften regnes ikke som virkedager). Hentede og utregnede saldoer lagres, mens saldoer du har ført eller overstyrt, står urørt. Utfallet per kilde lagres i `kildestatus`, så et hull kan vise lenke og feilmelding. Se ADR 0004.
- Kjør lokalt: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/daily`.

## Import fra regnearket

Historikken fra det gamle regnearket importeres én gang med skriptene i `scripts/import/` (ADR 0002). De er knyttet til arkoppsettet i regnearket og er ikke en del av appen. Eksporten og oppsettfila inneholder personlige data og skal ikke sjekkes inn (`*.xlsx` og `scripts/import/oppsett.json` står i `.gitignore`).

1. Last ned regnearket som xlsx (Fil → Last ned → Microsoft Excel). Formlene erstattes av de lagrede resultatene, og det er dem importen leser.
2. Kopier `scripts/import/oppsett.eksempel.json` til en lokal fil, og fyll inn radetikettene fra årsarkene:
   - `kontoer`: hver radetikett i kolonne A blir en konto med `kategori` og eventuelt `navn`, `eiendelstype`, `pantIBolig` og `kryptokilde`. En etikett som står to ganger, heter «Etikett (2)» andre gang. `null` hopper over raden, og den må da være tom eller 0 overalt.
   - `rabatter`: etikettene i blokken «Verdisettingsrabatt» → eiendelstype (`null` = brukes ikke). `ekstraRabatter` legges inn for hvert år, f.eks. `"losore": 1` fordi arket holder løsøre utenfor ligningsverdien.
   - `fondskonto`: radetiketten til kontoen fondstransaksjoner uten konto føres på. Den blir en fondskonto.
   - `fondskontoer` (valgfri): kobler verdiene i kontokolonnen (kolonne I) i fondskjøpsarket til radetiketter, f.eks. `{ "ASK": "Aksjesparekonto" }`. Kontoene blir fondskontoer.
   - `kryptorabatt`: eiendelstypen med satsen arket brukte på krypto.
   - `rettelser`: flytter en transaksjon i «Fondkjøp» til et annet fond (dato + fond → nyttFond) når fondsnavnet i arket er feil. Kontrollen advarer om andelskurser som er langt unna fondets andre kurser.
3. Kjør kontrollen: `bun run import:kontroll <eksport.xlsx> <oppsett.json>`. Den regner ut alle summer på nytt med appens utregningsmodul og sammenligner med arket. Det eneste tillatte avviket er skattemessig formue, som skal være nøyaktig krypto × rabatt høyere fordi krypto ikke har verdsettelsesrabatt. Legg til `--vis-belop` for å se tallene i avvikene.
4. Importer: `DATABASE_URL=... bun run import:kjor <eksport.xlsx> <oppsett.json>`. Skriptet kjører kontrollen først og skriver ingenting om den feiler. Alt skrives i én transaksjon.

Hva som importeres:

- Hver månedskolonne blir en månedsavslutning med saldoene slik de står (kilde manuell, gjeld som positivt beløp, avrundet til øre). Den første kolonnen i et årsark, som er en kopi av året før (overskriften er et årstall), hoppes over.
- «End-of-year» og «Nåværende» blir nåstatus datert 31. desember i året.
- Ligningsverdien på boligen blir formuesverdi per år, og satsene i «Verdisettingsrabatt» blir verdsettelsesrabatter per år.
- Alle rader i «Fondkjøp» blir fondstransaksjoner, med identifikatoren fra fondsoversiktene til høyre i arket.

Importen kan kjøres på nytt: kontoer kobles på navn, saldoer, formuesverdier og rabatter oppdateres med upsert, og fondstransaksjoner har en naturlig nøkkel (konto, verdipapir, dato, antall, andelskurs) og legges ikke inn to ganger. Kurser, boligprisindeks, BTC-beholdning og kjøpesum for boligen importeres ikke.
