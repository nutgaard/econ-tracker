# Transaksjoner hentes fra bankens API for privatkunder og kategoriseres med regler før språkmodell

Forbruk utledes av transaksjonene på kontiene i banken. SpareBank 1 tilbyr et eget API for privatkunder («Personlig klient»): kunden registrerer selv en app, logger inn med BankID og får et refresh token som cron-jobben bruker til å hente saldoer og transaksjoner uten tilsyn. Vi bruker det fremfor en PSD2-aggregator, fordi det er gratis, kommer direkte fra banken og ikke krever en tredjepart. Ifølge utviklerportalen varer tilgangstokenet i 10 minutter og refresh tokenet i 365 dager. Når det går ut, må du logge inn med BankID på nytt, og det blir et steg i guiden. Tokenene gir også tilgang til å flytte penger, så refresh tokenet lagres kryptert, og vi bruker bare API-ene som leser.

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
- Uavklart til første ekte kall: om banken faktisk roterer refresh tokenet, og hvilke utløpsfelter tokensvaret har; fortegnet på saldoen til kredittkortet (vi antar negativ når du skylder, og lagrer den som positiv gjeld); og hvor langt tilbake historikken går.
- Gir banken en egen kategori, kan den brukes som hint til språkmodellen.
- Bankkonti får kontotype bank og kilden hentet, så de forsvinner som hull i guiden (ADR 0001).
