CREATE TYPE "public"."kryptokilde" AS ENUM('coinbase', 'manuell');--> statement-breakpoint
CREATE TABLE "kryptobeholdning" (
	"id" serial PRIMARY KEY NOT NULL,
	"konto_id" integer NOT NULL,
	"dato" date NOT NULL,
	"antall" numeric(20, 8) NOT NULL,
	"kilde" "kilde" NOT NULL,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kryptobeholdning_konto_dato_kilde" UNIQUE("konto_id","dato","kilde"),
	CONSTRAINT "kryptobeholdning_ikke_negativ" CHECK ("kryptobeholdning"."antall" >= 0)
);
--> statement-breakpoint
ALTER TABLE "konto" ADD COLUMN "kryptokilde" "kryptokilde";--> statement-breakpoint
ALTER TABLE "kryptobeholdning" ADD CONSTRAINT "kryptobeholdning_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE cascade ON UPDATE no action;