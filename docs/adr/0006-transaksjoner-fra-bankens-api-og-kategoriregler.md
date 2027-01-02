# Transaksjoner hentes fra bankens API for privatkunder og kategoriseres med regler før språkmodell

Forbruk utledes av transaksjonene på kontiene i banken. SpareBank 1 tilbyr et eget API for privatkunder («Personlig klient»): kunden registrerer selv en app, logger inn med BankID og får et refresh token som cron-jobben bruker til å hente saldoer og transaksjoner uten tilsyn. Vi bruker det fremfor en PSD2-aggregator, fordi det er gratis, kommer direkte fra banken og ikke krever en tredjepart. Tilgangstokenet varer i 10 minutter. Utviklerportalen sier at refresh tokenet varer i 365 dager, men i praksis gir banken et nytt refresh token med 60 dagers levetid ved hver fornyelse (se Consequences), så den daglige jobben holder tilgangen i live. Går den ut, må du logge inn med BankID på nytt, og det blir et steg i guiden. Tokenene gir også tilgang til å flytte penger, så refresh tokenet lagres kryptert, og vi bruker bare API-ene som leser.

Vi kan ikke stole på at banken leverer kategori, så vi kategoriserer selv. Kategoriregler (motpart, eventuelt med eksakt beløp) går først. Bare transaksjoner ingen regel treffer, sendes til en språkmodell (OpenAI), med dato, motpart, tekst, beløp, valuta og transaksjonskode, aldri kontonummer eller saldo. Gjetningen blir en regel med en gang, så modellen spørres én gang per ny motpart, og når du retter en kategori, endres regelen.

## Considered options

- PSD2 via aggregator (Enable Banking i gratismodus for personlig bruk): dekker mange banker, men legger en tredjepart mellom oss og banken. Aktuell om vi senere trenger en bank uten eget API for privatkunder. GoCardless (Nordigen) tar ikke inn nye brukere, og Tink, Neonomics og Salt Edge har ingen gratis tilbud for personlig bruk.
- Språkmodell på hver transaksjon: dyrere og tregere, og samme motpart kunne fått ulik kategori fra måned til måned.

## Consequences

- Avklart fra utviklerportalen (OAuth-veiledningen og Swagger-definisjonene for Accounts v5 og Transactions v1), før første ekte kall:
  - OAuth går mot `https://api.sparebank1.no/oauth/authorize` og `/oauth/token`. Vekslingen sender kode, `state` og `redirect_uri`, og fornyelsen sender `refresh_token`. Eksempelsvaret på fornyelse har et nytt refresh token, så vi lagrer det med en gang, før saldoene hentes. Utløpet er det korteste av `refresh_token_expires_in` og `refresh_token_absolute_expires_in`, eller 365 dager om ingen er oppgitt.
  - Kontoer: `GET /personal/banking/accounts` med `Accept: application/vnd.sparebank1.v5+json`. Hver konto har `key`, `name`, `description`, `balance` (bokført saldo), `availableBalance`, `currencyCode` og `type` (bl.a. `USER`, `SAVING`, `BSU`, `STOCKSAVING`, `CREDITCARD`). `key` brukes som stabil ID.
  - Kredittkort er bare med med `includeCreditCardAccounts=true`, og utelates uten feil om de ikke kan hentes. For et kredittkort er `name` det maskerte kortnummeret og `description` produktnavnet, så produktnavnet brukes. Kortet blir gjeld.
  - Transaksjoner: `GET /personal/banking/transactions` med `accountKey`, `fromDate`, `toDate` og kilde `RECENT`, `HISTORIC` eller `ALL`. `id` er kryptert og ikke varig, og `nonUniqueId` er ikke unik alene, så vi må lage vår egen nøkkel mot duplikater. En transaksjon har bl.a. `date` (UTC, millisekunder), `amount`, `currencyCode`, `description`, `cleanedDescription`, `remoteAccountName`, `remoteAccountNumber`, `merchant`, `mcc`, `typeCode`, `typeText` og `bookingStatus` (`PENDING` eller `BOOKED`). `GET /transactions/classified` gir bankens egen kategori (`main`, `sub` og `confidence`). Eksporten til CSV kan dekke høyst fem år.
- Funnet ved de første ekte kallene (desember 2026):
  - Banken roterer refresh tokenet. Hver fornyelse gir et nytt refresh token, og det korteste utløpet i svaret er 60 dager fra fornyelsen. Utløpet flytter seg derfor én dag fram for hver daglige kjøring. Tilgangen går bare ut om jobben ikke har klart å fornye på 60 dager, eller om banken har en absolutt grense vi ikke har sett ennå. Da viser siden Banken «Tilgangen gikk ut», og bankkontoene får feilen i kildestatus.
  - Kontoene kom slik Accounts v5 beskriver dem, med kredittkortet når det ble bedt om. Kredittkortet ble gjeld, og saldoen 0 ble vist som 0.
- Transaksjonene hentes for alle kontoene i banken, også de som ikke er knyttet til en konto i appen, og bare de bokførte lagres. Nøkkelen er en hash av konto, `nonUniqueId`, dato, beløp og tekst, med et løpenummer for like transaksjoner samme dag. En henting dekker alltid hele dager, så løpenummeret blir det samme neste gang, og lagringen er en upsert på nøkkelen.
- Første henting etter en innlogging (i callbacken, og ellers i den daglige jobben) tar all historikken: kilde `ALL` fra fem år tilbake, som er det eksporten dekker. Deretter henter den daglige jobben 30 dager bakover, så transaksjoner som bokføres sent, kommer med.
- Funnet ved første ekte henting av transaksjoner (januar 2027):
  - En `fromDate` fem år tilbake godtas. En dato lenger tilbake gir 400, så fem år er all historikken banken gir, og vinduet går aldri lenger.
  - Banken deler ikke opp svaret: én henting for fem år ga like mange transaksjoner som én henting per år.
  - Nøkkelen holder. Den var unik for hver bokførte transaksjon, og en henting av de siste 30 dagene ga bare nøkler som fantes fra før, selv om `source` er `ALL` eller `HISTORIC` for den samme transaksjonen. `nonUniqueId` fantes på alle.
  - Transaksjonen har ikke `merchant`. Motparten er `remoteAccountName`, og uten den den rensede teksten (`cleanedDescription`). Noen få mangler `description`.
  - `remoteAccountName` bruker den gamle 7-bits norske kodingen (ISO 646-NO), der `[`, `\` og `]` står for Æ, Ø og Å. Den gjøres om når motparten leses. `description` er rå tekst med kortnummer, dato og kurs, og den inngår i nøkkelen. Fanen viser `cleanedDescription` når den finnes.
  - `amount` er i kontoens valuta (`accountCurrency`), også for kjøp i utlandet. `currencyCode` er valutaen kjøpet ble gjort i, med beløpet i `currencyAmount`. Sammenlignet på kjøp i EUR og USD: `amount` var beløpet i NOK etter kurs.
  - Transaksjonen har også `classificationInput`, som kan være et hint til kategoriseringen.
  - Banken filtrerer vinduet på en annen dato enn `date`: noen transaksjoner i 30-dagersvinduet har en `date` litt før `fromDate`. Det gjør ingenting, de har samme nøkkel.
  - Mange kall på kort tid gir 429. Den daglige jobben gjør ett kall per konto, så det er ikke noe problem der.
  - Kredittkortet har de samme feltene, pluss `creditCardIdentifiers` og `mccGroup`. Kjøp er negative og innbetalinger positive, nøklene var unike, og alle transaksjonene fikk en motpart.
- Fortsatt uavklart: fortegnet på saldoen til kredittkortet når du skylder noe. Saldoen var 0 da vi sjekket. Vi antar at den er negativ, og lagrer den som positiv gjeld.
- Gir banken en egen kategori, kan den brukes som hint til språkmodellen.
- Bankkonti får kontotype bank og kilden hentet, så de forsvinner som hull i guiden (ADR 0001).
