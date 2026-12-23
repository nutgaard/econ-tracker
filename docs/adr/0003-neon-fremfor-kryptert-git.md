# Data lagres i Neon Postgres og ikke kryptert i git

Dataene skal være tilgjengelige fra flere maskiner og ikke åpne for andre. Vi vurderte å lagre en kryptert datafil i git-repoet, men valgte Neon Postgres på Vercel. Cron-jobber som henter kurser og saldoer må kunne skrive data, og det er tungvint å la en cron committe til git. Krypteringsnøkkelen måtte uansett ha ligget på Vercel, så git ville ikke gitt noen ekstra sikkerhet. Tilgangen styres med innlogging via GitHub/Google og en hviteliste der bare eieren slipper inn.
