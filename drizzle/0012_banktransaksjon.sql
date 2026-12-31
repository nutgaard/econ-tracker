CREATE TABLE "banktransaksjon" (
	"nokkel" text PRIMARY KEY NOT NULL,
	"bankkonto" text NOT NULL,
	"dato" date NOT NULL,
	"belop" numeric(16, 2) NOT NULL,
	"valuta" text NOT NULL,
	"tekst" text NOT NULL,
	"motpart" text,
	"motkonto" text,
	"typekode" text,
	"hentet" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bankkonto" ADD COLUMN "historikk_hentet" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "banktransaksjon" ADD CONSTRAINT "banktransaksjon_bankkonto_bankkonto_nokkel_fk" FOREIGN KEY ("bankkonto") REFERENCES "public"."bankkonto"("nokkel") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "banktransaksjon_dato_idx" ON "banktransaksjon" USING btree ("dato");