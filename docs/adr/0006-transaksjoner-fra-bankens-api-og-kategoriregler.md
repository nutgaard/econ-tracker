# Transaksjoner hentes fra bankens API for privatkunder og kategoriseres med regler før språkmodell

Forbruk utledes av transaksjonene på kontiene i banken. SpareBank 1 tilbyr et eget API for privatkunder («Personlig klient»): kunden registrerer selv en app, logger inn med BankID og får et refresh token som cron-jobben bruker til å hente saldoer og transaksjoner uten tilsyn. Vi bruker det fremfor en PSD2-aggregator, fordi det er gratis, kommer direkte fra banken og ikke krever en tredjepart. Ifølge utviklerportalen varer tilgangstokenet i 10 minutter og refresh tokenet i 365 dager. Når det går ut, må du logge inn med BankID på nytt, og det blir et steg i guiden. Tokenene gir også tilgang til å flytte penger, så refresh tokenet lagres kryptert, og vi bruker bare API-ene som leser.

Vi kan ikke stole på at banken leverer kategori, så vi kategoriserer selv. Kategoriregler (motpart, eventuelt med eksakt beløp) går først. Bare transaksjoner ingen regel treffer, sendes til en språkmodell (OpenAI), med dato, motpart, tekst, beløp, valuta og transaksjonskode, aldri kontonummer eller saldo. Gjetningen blir en regel med en gang, så modellen spørres én gang per ny motpart, og når du retter en kategori, endres regelen.

## Considered options

- PSD2 via aggregator (Enable Banking i gratismodus for personlig bruk): dekker mange banker, men legger en tredjepart mellom oss og banken. Aktuell om vi senere trenger en bank uten eget API for privatkunder. GoCardless (Nordigen) tar ikke inn nye brukere, og Tink, Neonomics og Salt Edge har ingen gratis tilbud for personlig bruk.
- Språkmodell på hver transaksjon: dyrere og tregere, og samme motpart kunne fått ulik kategori fra måned til måned.

## Consequences

- Uavklart til første ekte kall: om fornyelse gir et nytt refresh token med ny levetid, hvor langt tilbake historikken går, hvilke felter en transaksjon har (stabil ID, motpart, eventuelt bankens egen kategori) og om kredittkortet er med. Saldohentingen (#25) er skrevet slik at den tåler begge svar, og funnene skal skrives inn her:
  - Refresh token: lagres kryptert med utløpet. Gir fornyelsen et nytt refresh token, lagres det med en gang, før saldoene hentes. Utløpet er det korteste av `refresh_token_expires_in` og `refresh_token_absolute_expires_in`, eller 365 dager om ingen er oppgitt. Funn: ikke avklart.
  - Kontoer: hentes fra `GET /personal/banking/accounts?includeCreditCardAccounts=true` med `Accept: application/vnd.sparebank1.v1+json`. Adapteren leser `key` (brukt som stabil ID), `name`, `balance`, `currencyCode` og `type`. Kontoer i annen valuta enn NOK hoppes over. Funn: ikke avklart.
  - Kredittkort: gjenkjennes på `type` lik `CREDITCARD`, og blir gjeld. Saldoen antas negativ når du skylder, og lagres som positiv gjeld. Funn: ikke avklart.
  - Transaksjoner (stabil ID, motpart, bankens kategori): ikke hentet ennå.
- Gir banken en egen kategori, kan den brukes som hint til språkmodellen.
- Bankkonti får kontotype bank og kilden hentet, så de forsvinner som hull i guiden (ADR 0001).
