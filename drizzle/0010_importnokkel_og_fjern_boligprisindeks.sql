-- Boligprisindeksen ble kopiert til indekskurs i 0004, og tabellen er ikke brukt siden.
DROP TABLE "boligprisindeks" CASCADE;--> statement-breakpoint
ALTER TABLE "fondstransaksjon" DROP CONSTRAINT "fondstransaksjon_naturlig_nokkel";--> statement-breakpoint
ALTER TABLE "fondstransaksjon" ADD COLUMN "importnokkel" text;--> statement-breakpoint
-- Transaksjonene som finnes, får samme nøkkel som importen lager (importplan.ts,
-- medImportnokler), så en ny import av regnearket ikke gir duplikater.
UPDATE "fondstransaksjon" AS f
SET "importnokkel" = n."nokkel"
FROM (
	SELECT t."id",
		concat_ws('|', 'regneark', k."navn", v."identifikator", t."dato"::text, trim_scale(t."antall")::text, trim_scale(t."andelskurs")::text)
		|| '|' || row_number() OVER (
			PARTITION BY t."konto_id", t."verdipapir_id", t."dato", t."antall", t."andelskurs" ORDER BY t."id"
		) AS "nokkel"
	FROM "fondstransaksjon" t
	JOIN "konto" k ON k."id" = t."konto_id"
	JOIN "verdipapir" v ON v."id" = t."verdipapir_id"
) AS n
WHERE f."id" = n."id";--> statement-breakpoint
ALTER TABLE "fondstransaksjon" ADD CONSTRAINT "fondstransaksjon_importnokkel" UNIQUE("importnokkel");
