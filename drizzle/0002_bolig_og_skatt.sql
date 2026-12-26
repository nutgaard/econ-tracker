CREATE TABLE "bolig" (
	"konto_id" integer PRIMARY KEY NOT NULL,
	"kjopesum" numeric(16, 2) NOT NULL,
	"indeks_ved_kjop" numeric(12, 4) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "boligprisindeks" (
	"id" serial PRIMARY KEY NOT NULL,
	"maned" text NOT NULL,
	"verdi" numeric(12, 4) NOT NULL,
	"kilde" "kilde" DEFAULT 'manuell' NOT NULL,
	CONSTRAINT "boligprisindeks_maned_unique" UNIQUE("maned"),
	CONSTRAINT "boligprisindeks_maned_format" CHECK ("boligprisindeks"."maned" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "formuesverdi" (
	"id" serial PRIMARY KEY NOT NULL,
	"konto_id" integer NOT NULL,
	"aar" integer NOT NULL,
	"verdi" numeric(16, 2) NOT NULL,
	CONSTRAINT "formuesverdi_konto_aar" UNIQUE("konto_id","aar")
);
--> statement-breakpoint
CREATE TABLE "verdsettelsesrabatt" (
	"id" serial PRIMARY KEY NOT NULL,
	"aar" integer NOT NULL,
	"eiendelstype" text NOT NULL,
	"sats" numeric(6, 5) NOT NULL,
	CONSTRAINT "verdsettelsesrabatt_aar_type" UNIQUE("aar","eiendelstype"),
	CONSTRAINT "verdsettelsesrabatt_sats" CHECK ("verdsettelsesrabatt"."sats" >= 0 and "verdsettelsesrabatt"."sats" <= 1)
);
--> statement-breakpoint
ALTER TABLE "konto" ADD COLUMN "pant_i_bolig" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "bolig" ADD CONSTRAINT "bolig_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formuesverdi" ADD CONSTRAINT "formuesverdi_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE cascade ON UPDATE no action;