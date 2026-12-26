# Historikken importeres som saldoer

Historiske måneder importeres fra regnearket som de saldoene som står der. Verdien av aksjesparekontoen og fond regnes altså ikke ut på nytt fra fondstransaksjoner og historiske andelskurser. Slik stemmer historikken med tallene du har sett og tatt beslutninger på. Utregning fra transaksjoner gjelder først fra den første månedsavslutningen i appen, så verdier før det kan avvike litt fra det transaksjonene tilsier. Det er med vilje.

## Consequences

- Rabatten for krypto rettes (krypto har ingen verdsettelsesrabatt), så den skattemessige formuen i historikken blir høyere enn i arket: arket brukte aksjerabatten på krypto, mens appen regner krypto med full verdi. Bortsett fra det skal importen gjenskape arkets summer nøyaktig, og det sjekkes mot arket.
- Den første kolonnen i hvert årsark er en kopi av året før, og den hoppes over. Kolonnene «End-of-year» og «Nåværende» importeres som nåstatus, med siste dag i året som dato.
