ALTER TABLE "banktransaksjon" ADD COLUMN "ren_tekst" text;--> statement-breakpoint
-- Neste henting tar all historikken på nytt, så eldre transaksjoner får renset tekst og rettet motpart.
UPDATE "bankkonto" SET "historikk_hentet" = NULL;
