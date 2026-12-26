CREATE TYPE "public"."kategori" AS ENUM('bankinnskudd', 'finansielle_investeringer', 'bolig', 'losore', 'gjeld');--> statement-breakpoint
CREATE TYPE "public"."kilde" AS ENUM('hentet', 'utregnet', 'manuell');--> statement-breakpoint
CREATE TABLE "konto" (
	"id" serial PRIMARY KEY NOT NULL,
	"navn" text NOT NULL,
	"kategori" "kategori" NOT NULL,
	"kilde" "kilde" DEFAULT 'manuell' NOT NULL,
	"eiendelstype" text,
	"avsluttet" date,
	"opprettet" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manedsavslutning" (
	"id" serial PRIMARY KEY NOT NULL,
	"maned" text NOT NULL,
	"opprettet" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manedsavslutning_maned_unique" UNIQUE("maned"),
	CONSTRAINT "maned_format" CHECK ("manedsavslutning"."maned" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "saldo" (
	"id" serial PRIMARY KEY NOT NULL,
	"konto_id" integer NOT NULL,
	"manedsavslutning_id" integer,
	"nastatus_dato" date,
	"belop" numeric(16, 2) NOT NULL,
	"kilde" "kilde" NOT NULL,
	"overstyrt" boolean DEFAULT false NOT NULL,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saldo_konto_manedsavslutning" UNIQUE("konto_id","manedsavslutning_id"),
	CONSTRAINT "saldo_konto_nastatus" UNIQUE("konto_id","nastatus_dato"),
	CONSTRAINT "saldo_manedsavslutning_eller_nastatus" CHECK (("saldo"."manedsavslutning_id" is null) <> ("saldo"."nastatus_dato" is null))
);
--> statement-breakpoint
ALTER TABLE "saldo" ADD CONSTRAINT "saldo_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saldo" ADD CONSTRAINT "saldo_manedsavslutning_id_manedsavslutning_id_fk" FOREIGN KEY ("manedsavslutning_id") REFERENCES "public"."manedsavslutning"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saldo_manedsavslutning_idx" ON "saldo" USING btree ("manedsavslutning_id");