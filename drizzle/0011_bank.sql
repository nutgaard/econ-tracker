ALTER TYPE "public"."kontotype" ADD VALUE 'bank' BEFORE 'fond';--> statement-breakpoint
CREATE TABLE "bankkonto" (
	"nokkel" text PRIMARY KEY NOT NULL,
	"navn" text NOT NULL,
	"kredittkort" boolean DEFAULT false NOT NULL,
	"konto_id" integer,
	"sist_sett" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bankkonto_konto" UNIQUE("konto_id")
);
--> statement-breakpoint
CREATE TABLE "banktilkobling" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"refresh_token" text NOT NULL,
	"refresh_token_utloper" timestamp with time zone NOT NULL,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "banktilkobling_en_rad" CHECK ("banktilkobling"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "bankkonto" ADD CONSTRAINT "bankkonto_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE set null ON UPDATE no action;