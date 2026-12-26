CREATE TABLE "fondstransaksjon" (
	"id" serial PRIMARY KEY NOT NULL,
	"konto_id" integer NOT NULL,
	"verdipapir_id" integer NOT NULL,
	"dato" date NOT NULL,
	"antall" numeric(20, 6) NOT NULL,
	"andelskurs" numeric(16, 6) NOT NULL,
	"opprettet" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fondstransaksjon_antall_ikke_null" CHECK ("fondstransaksjon"."antall" <> 0),
	CONSTRAINT "fondstransaksjon_andelskurs_positiv" CHECK ("fondstransaksjon"."andelskurs" > 0)
);
--> statement-breakpoint
CREATE TABLE "verdipapir" (
	"id" serial PRIMARY KEY NOT NULL,
	"navn" text NOT NULL,
	"identifikator" text NOT NULL,
	"opprettet" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "verdipapir_identifikator_unique" UNIQUE("identifikator")
);
--> statement-breakpoint
CREATE TABLE "verdipapirkurs" (
	"id" serial PRIMARY KEY NOT NULL,
	"verdipapir_id" integer NOT NULL,
	"dato" date NOT NULL,
	"verdi" numeric(16, 6) NOT NULL,
	"kilde" "kilde" NOT NULL,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "verdipapirkurs_verdipapir_dato_kilde" UNIQUE("verdipapir_id","dato","kilde"),
	CONSTRAINT "verdipapirkurs_positiv" CHECK ("verdipapirkurs"."verdi" > 0)
);
--> statement-breakpoint
ALTER TABLE "konto" ADD COLUMN "fondskonto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "fondstransaksjon" ADD CONSTRAINT "fondstransaksjon_konto_id_konto_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fondstransaksjon" ADD CONSTRAINT "fondstransaksjon_verdipapir_id_verdipapir_id_fk" FOREIGN KEY ("verdipapir_id") REFERENCES "public"."verdipapir"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdipapirkurs" ADD CONSTRAINT "verdipapirkurs_verdipapir_id_verdipapir_id_fk" FOREIGN KEY ("verdipapir_id") REFERENCES "public"."verdipapir"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fondstransaksjon_konto_idx" ON "fondstransaksjon" USING btree ("konto_id");