CREATE TYPE "public"."indeks" AS ENUM('btc-nok', 'boligprisindeks');--> statement-breakpoint
CREATE TABLE "indekskurs" (
	"id" serial PRIMARY KEY NOT NULL,
	"indeks" "indeks" NOT NULL,
	"dato" date NOT NULL,
	"verdi" numeric(16, 6) NOT NULL,
	"kilde" "kilde" NOT NULL,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indekskurs_indeks_dato_kilde" UNIQUE("indeks","dato","kilde"),
	CONSTRAINT "indekskurs_positiv" CHECK ("indekskurs"."verdi" > 0)
);
--> statement-breakpoint
-- Flytt boligprisindeksen som er ført til den felles indekstabellen (datert den første i måneden).
INSERT INTO "indekskurs" ("indeks", "dato", "verdi", "kilde")
SELECT 'boligprisindeks', to_date("maned" || '-01', 'YYYY-MM-DD'), "verdi", "kilde"
FROM "boligprisindeks"
WHERE "verdi" > 0
ON CONFLICT DO NOTHING;
