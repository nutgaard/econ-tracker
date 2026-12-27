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
Hvordan saldoen på en konto fylles ut: manuell, bank, fond, krypto eller bolig. Eieren velger den per konto, og kilden følger av den (manuell gir manuell, bank gir hentet, de andre gir utregnet).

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

### Forbruk

**Transaksjon**:
Én bevegelse av penger inn på eller ut av en av kontoene dine i banken, slik banken har bokført den, med dato, beløp, motpart og tekst. Hentes fra banken.
_Unngå_: Post, bevegelse, fondstransaksjon (det er et annet begrep)

**Transaksjonskategori**:
Hva en transaksjon gjelder, valgt fra en fast liste i to nivåer: hovedkategori og underkategori (f.eks. Mat › Dagligvarer). Hver transaksjon har nøyaktig én. Heter bare «kategori» i fanen Forbruk.
_Unngå_: Tag, merkelapp, kategori (alene, i koden: det er kontoens kategori)

**Daglig konto**:
En konto i banken for løpende bruk: brukskonto, regningskonto eller kredittkort. Andre konti i banken (sparekonto, BSU) er det ikke.

**Intern overføring**:
Penger flyttet mellom to daglige konti, f.eks. fra brukskonto til regningskonto eller innbetaling av kredittkortregningen. Den får ingen kategori og teller ikke som inntekt eller utgift. Overføring fra en daglig konto til en sparekonto er sparing, ikke intern, og overføring andre veien er negativ sparing. Bevegelser mellom konti som ikke er daglige (f.eks. fondskjøp fra sparekontoen) er verken utgift eller sparing.

**Inntekt**:
Penger som kommer inn på en daglig konto og ikke er en intern overføring, f.eks. lønn. En refusjon (også via Vipps) kan i stedet få samme kategori som utgiften den dekker, og trekkes da fra den.

**Utgifter**:
Penger som går ut av de daglige kontiene og ikke er en intern overføring, sparing medregnet.

**Forbruk**:
Utgifter minus det som hører til utgiftsgruppen Sparing: pengene som faktisk er brukt opp. Fanen som viser utgifter, inntekt og forbruk, heter også Forbruk.
_Unngå_: forbruk om alt som går ut (bruk utgifter)

**Utgiftsgruppe**:
Den grove inndelingen av utgifter i fire: Faste utgifter, Dagligvarer, Variable utgifter og Sparing. Hver underkategori hører til én utgiftsgruppe.

**Kategoriregel**:
En regel som gir transaksjoner med en bestemt motpart eller tekst en bestemt kategori. Den lages når du retter kategorien på en transaksjon, og nye transaksjoner som treffer regelen, får kategorien uten at en språkmodell blir spurt.

**Gjettet kategori**:
En kategori en språkmodell har foreslått for en transaksjon som ingen kategoriregel traff. Den gjelder med en gang, og markeres til du har bekreftet eller rettet den.
