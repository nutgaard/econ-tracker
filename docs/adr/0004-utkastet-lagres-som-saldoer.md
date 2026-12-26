# Utkastet til månedsavslutning lagres som saldoer

Utregnede saldoer for bolig, fond og krypto ble først regnet ut hver gang en side ble vist, og bare førte saldoer ble lagret. Nå skriver utkastgeneratoren de hentede og utregnede saldoene inn i månedsavslutningen som vanlige saldoer med kilde. Det som er lagret, er det som vises: tabellen, grafen og summene leser bare lagrede saldoer, og ingen side regner ut en saldo på egen hånd.

Generatoren (`lagUtkast` i `src/domain/utkast.ts`) er en ren funksjon. Den velger kursene fra siste virkedag og gir ut saldoene og en liste over hull. `utkastendringer` sier hva som skal skrives: en saldo du har ført (kilde manuell) eller overstyrt, røres aldri, og en tidligere hentet eller utregnet saldo som ikke lenger kan regnes ut, fjernes. Å lage utkastet på nytt gir samme resultat.

## Consequences

- Den daglige jobben lager utkastet for forrige måned på nytt hver dag. En boligprisindeks som kommer sent, eller en kilde som virker igjen, fyller da inn saldoen uten at du gjør noe. Når du lagrer en måned som er omme, lages utkastet for den måneden også på nytt.
- Hull lagres ikke. De regnes ut fra utkastet og de lagrede saldoene når de trengs (`hentUtkast`), så et hull forsvinner så snart det er fylt.
- Utfallet av siste henting per kilde lagres i `kildestatus`, så et hull kan vise lenke til kilden og hvorfor hentingen feilet.
- En kurs eller hentet beholdning eldre enn sju dager før siste virkedag brukes ikke. Da har kilden feilet, og det blir et hull i stedet for en utdatert saldo.
- Måneder fra før denne endringen får ikke utregnede saldoer før de lagres på nytt. Importert historikk (ADR 0002) får ikke saldoer regnet ut i ettertid, fordi ingenting regner ut eldre måneder av seg selv.
