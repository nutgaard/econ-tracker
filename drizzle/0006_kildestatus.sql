CREATE TABLE "kildestatus" (
	"maal" text PRIMARY KEY NOT NULL,
	"kilde" text NOT NULL,
	"lenke" text NOT NULL,
	"melding" text,
	"oppdatert" timestamp with time zone DEFAULT now() NOT NULL
);
