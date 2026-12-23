# Månedsavslutningen lages automatisk, og hver saldo har en kilde

Hele poenget med trackeren er å slippe å føre tall for hånd. Ved månedsskiftet lager systemet derfor selv et utkast til månedsavslutning, med alle saldoer det kan hente (bank, Coinbase, børs, boligprisindeks) eller regne ut (beholdning × kurs, kjøpesum × indeks). Hver saldo er merket med kilde: hentet, utregnet eller manuell. Manuell føring fyller bare hullene der det ennå ikke finnes en automatisk kilde.

## Consequences

- Konti går over fra manuell til automatisk kilde én for én (bank-API-er i v2), uten at modellen endres. Guiden spør bare om det som mangler, og blir mindre etter hvert.
- I v1 føres manuelle bankkontoer slik de står når du fyller ut, uten å justere for lønn. Det godtar vi som en tilnærming. Når en konto får transaksjoner fra banken, kan saldoen rett før lønn regnes ut nøyaktig.
- Vi bygger ikke manuelle hjelpesteg som lønnstrekk, fordi de blir overflødige så snart kildene er automatiske.
