# Økonomitracker

Personlig oversikt over formuesutvikling: månedlige saldoer på eiendeler og gjeld, og hva som driver endringene.

## Språk

### Balanse

**Konto**:
Én enkelt eiendel eller gjeldspost som følges over tid (f.eks. sparekonto, aksjesparekonto, boliglån).
_Unngå_: Post, linje

**Saldo**:
Verdien av en konto på et gitt tidspunkt, målt i NOK.
_Unngå_: Beløp, verdi (alene)

**Månedsavslutning**:
Saldoen på alle konti ved utgangen av en måned (rett før lønn siste virkedag), samlet automatisk der det er mulig.
_Unngå_: Avregning, månedssaldo

**Siste virkedag**:
Siste dag i måneden som ikke er helg, norsk helligdag, julaften (24. desember) eller nyttårsaften (31. desember). Månedsavslutningen gjelder denne dagen, og kursene velges herfra (ADR 0005).

**Fersk kurs**:
En hentet kurs eller beholdning fra de siste sju dagene før siste virkedag. En eldre hentet kurs brukes ikke; da blir det et hull (ADR 0005).

**Utkast**:
Månedsavslutningen slik systemet lager den selv: alle saldoer som kan hentes eller regnes ut, og en liste over hull.

**Hull**:
En konto i utkastet uten saldo, fordi den må føres manuelt eller fordi en kurs eller beholdning mangler. Fylles i guiden.

**Kilde**:
Hvor en saldo, kurs eller beholdning kommer fra: hentet automatisk, utregnet fra beholdning og kurs, eller ført manuelt. Bare disse tre verdiene.
_Unngå_: kilde om tjenesten tallene hentes fra (bruk datakilde)

**Kontotype**:
Hvordan saldoen på en konto fylles ut: manuell, fond, krypto eller bolig. Eieren velger den per konto, og kilden følger av den (manuell gir manuell, de andre gir utregnet).

**Datakilde**:
Den eksterne tjenesten en kurs hentes fra (f.eks. Oslo Børs, Coinbase, Eiendom Norge). Kryptobeholdninger hentes ikke, de føres manuelt. I koden snakker en adapter med datakilden, og kildestatus er utfallet av siste henting fra den.
_Unngå_: kilde (alene)

**Overstyrt**:
En hentet eller utregnet saldo du har rettet for hånd. Den beholder kilden, og utkastet skriver aldri over den.

**Guiden**:
Stegene for å fullføre månedsavslutningen for forrige måned: fylle hull, føre nye fondstransaksjoner, kontrollere og overstyre utregnede verdier og se endringen fra forrige måned før du lagrer.

**Nåstatus**:
Saldoene slik de er akkurat nå, utenfor en månedsavslutning.
_Unngå_: Nåværende, live

**Eiendel**:
Konto med positiv verdi som inngår i formuen.

**Gjeld**:
Konto med forpliktelse som trekkes fra formuen.
_Unngå_: Lån (som samlebegrep)

**Bankinnskudd**:
Eiendeler som står som kontanter eller på bankkonto, tilgjengelig umiddelbart.
_Unngå_: Cash, likvide midler

**Finansielle investeringer**:
Eiendeler plassert i verdipapirer eller kryptovaluta (fond, aksjesparekonto, BSU, krypto).
_Unngå_: Likvide midler

**Aksjesparekonto**:
Konto for fond og aksjer med egne skatteregler; i denne trackeren inneholder den fondsandeler.
_Unngå_: ASK (i brukerflaten)

**Bolig**:
Eiendel i form av egen bolig, verdsatt til estimert markedsverdi inkludert fellesgjeld.
_Unngå_: Leilighet

**Kjøpesum**:
Prisen boligen ble kjøpt for inkludert fellesgjeld, sammen med boligprisindeksen på kjøpstidspunktet.

**Boligprisindeks**:
Eiendom Norges indeks for prisutvikling på bolig, brukt til å fremskrive boligens markedsverdi fra kjøpesummen.
_Unngå_: Pris index eiendom

**Løsøre**:
Andre fysiske eiendeler med verdi (f.eks. elektronikk).
_Unngå_: DIV, diverse

**Fellesgjeld**:
Boligens andel av borettslagets gjeld.

**Andel av formue**:
En kontos saldo som prosent av sum eiendeler.
_Unngå_: Fordeling, andel (alene)

**Nettoformue**:
Sum eiendeler minus sum gjeld, til markedsverdi.
_Unngå_: Resultat

**Belåningsgrad**:
Gjeld med pant i boligen (boliglån og fellesgjeld) delt på boligens markedsverdi.

### Skatt

**Formuesverdi**:
Den skattemessige verdien av en eiendel, etter at verdsettelsesrabatt er trukket fra.
_Unngå_: Ligningsverdi

**Verdsettelsesrabatt**:
Prosentsats som reduserer formuesverdien til en eiendelstype; den fastsettes per inntektsår, og noen eiendelstyper (f.eks. krypto) har ingen.

**Skattemessig formue**:
Sum formuesverdi av eiendeler minus gjeld, slik Skatteetaten beregner den.
_Unngå_: Ligningsverdi

### Fond

**Fondsandel**:
En enhet i et verdipapirfond.
_Unngå_: Andel (alene)

**Beholdning**:
Antall fondsandeler eller kryptoenheter du eier av ett verdipapir på et gitt tidspunkt.

**Andelskurs**:
Verdien av én fondsandel på en gitt dag.
_Unngå_: NAV (i brukerflaten)

**Fondstransaksjon**:
Kjøp eller salg av fondsandeler på en gitt dato til en gitt andelskurs.
_Unngå_: Fondkjøp

### Utvikling

**Nettoinnskudd**:
Innskudd minus uttak på en investeringskonto i en periode.

**Avkastning**:
Endring i saldo som ikke skyldes nettoinnskudd, altså markedsbevegelse.

**Trend**:
Gjennomsnittlig endring per måned i en serie, lest som stigningstallet til den rette linja som passer best til saldoene i en periode. Oppgis for hele perioden og for de siste 12 månedene.
_Unngå_: interpolasjon, vekst (alene)
