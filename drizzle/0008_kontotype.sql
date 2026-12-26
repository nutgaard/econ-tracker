CREATE TYPE "public"."kontotype" AS ENUM('manuell', 'fond', 'krypto', 'bolig');--> statement-breakpoint
ALTER TABLE "konto" ADD COLUMN "kontotype" "kontotype" DEFAULT 'manuell' NOT NULL;--> statement-breakpoint
-- Kontotypen avledes fra det som før lå spredt: fondskonto, en ført kjøpesum og kryptokilde.
UPDATE "konto" SET "kontotype" = 'fond' WHERE "fondskonto";--> statement-breakpoint
UPDATE "konto" SET "kontotype" = 'bolig' WHERE "id" IN (SELECT "konto_id" FROM "bolig");--> statement-breakpoint
UPDATE "konto" SET "kontotype" = 'krypto' WHERE "kryptokilde" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "konto" ADD CONSTRAINT "konto_kryptokilde_bare_for_krypto" CHECK (("konto"."kryptokilde" is not null) = ("konto"."kontotype" = 'krypto'));
