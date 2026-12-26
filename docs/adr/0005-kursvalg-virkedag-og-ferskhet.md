# Kursvalg: siste virkedag, ferskhet og manuelle kurser

Utkastet til månedsavslutning (ADR 0004) velger kurser og beholdninger etter tre regler som ikke sto i spesifikasjonen. De er beholdt og samlet her.

**Siste virkedag.** Månedsavslutningen gjelder siste dag i måneden som ikke er lørdag, søndag, norsk helligdag, julaften (24. desember) eller nyttårsaften (31. desember). Julaften og nyttårsaften er ikke helligdager, men bankene og Oslo Børs holder stengt, så det kommer ingen kurser og ingen lønn de dagene (`sisteVirkedag` i `src/domain/virkedag.ts`).

**Ferskhet.** En hentet kurs eller beholdning brukes bare om den er fra de siste sju dagene før siste virkedag (`MAKS_KURSALDER_DAGER` i `src/domain/utkast.ts`). Andelskurser kommer gjerne én til to virkedager sent, og sju dager dekker det og en lang helg. En eldre kurs betyr at kilden har feilet, og da blir det et hull med lenke til kilden i stedet for en utdatert saldo. En manuelt ført beholdning gjelder til en ny føres, fordi den ikke kommer fra en kilde som kan feile.

**Manuelle kurser.** En kurs er en observasjon for én dag. Når en manuell og en hentet kurs finnes samme dag, går den manuelle foran (`sisteKurs` i `src/domain/kursvalg.ts`). Ellers vinner den nyeste kursen på eller før siste virkedag, uansett kilde. Guiden fører manuelle kurser på siste virkedag, så en overstyring fra guiden gjelder alltid måneden den ble ført for. En manuell kurs ført for en tidligere dag retter den dagen, men en nyere hentet kurs er nyere informasjon og går foran.

## Considered options

- La en manuell kurs innenfor ferskhetsvinduet gå foran en nyere hentet kurs. Forkastet: en kurs du førte for å fylle et hull midt i måneden, ville da skjule riktige kurser som kom etterpå, og det er vanskelig å se hvorfor saldoen ikke endrer seg.

## Consequences

- Vil du overstyre kursen for en måned utenom guiden, før den på siste virkedag.
- `kildestatus` lagrer utfallet av siste henting per mål, så hullet kan vise lenke og feilmelding (ADR 0004).
