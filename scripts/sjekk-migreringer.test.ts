import { describe, expect, test } from "bun:test";
import { migreringsnummer, sjekkMigreringer, umerkedeDrop } from "./sjekk-migreringer";

describe("umerkedeDrop", () => {
  test("finner DROP uten bevisst-kommentar", () => {
    expect(umerkedeDrop(`ALTER TABLE "a" DROP COLUMN "b";`)).toEqual([`ALTER TABLE "a" DROP COLUMN "b";`]);
    expect(umerkedeDrop(`DROP TABLE "a";`)).toHaveLength(1);
    expect(umerkedeDrop(`drop type "t";`)).toHaveLength(1);
    expect(umerkedeDrop(`ALTER TABLE "a" DROP CONSTRAINT "c";`)).toHaveLength(1);
  });

  test("godtar DROP med bevisst-kommentar rett foran", () => {
    expect(umerkedeDrop(`-- bevisst: kolonnen er flyttet\nALTER TABLE "a" DROP COLUMN "b";`)).toEqual([]);
  });

  test("bevisst-kommentaren gjelder bare setningen den står foran", () => {
    const sql = `-- bevisst: tabellen er tom\nDROP TABLE "a";--> statement-breakpoint\nDROP TABLE "b";`;
    expect(umerkedeDrop(sql)).toEqual([`DROP TABLE "b";`]);
  });

  test("krever en grunn og godtar ikke andre kommentarer", () => {
    expect(umerkedeDrop(`-- bevisst:\nDROP TABLE "a";`)).toHaveLength(1);
    expect(umerkedeDrop(`-- ikke brukt\nDROP TABLE "a";`)).toHaveLength(1);
  });

  test("ignorerer DROP DEFAULT, DROP NOT NULL og DROP i kommentarer", () => {
    const sql = `ALTER TABLE "a" ALTER COLUMN "b" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "a" ALTER COLUMN "b" DROP NOT NULL;--> statement-breakpoint
-- DROP TABLE nevnes bare her
CREATE TABLE "c" ("id" serial);`;
    expect(umerkedeDrop(sql)).toEqual([]);
  });
});

describe("sjekkMigreringer", () => {
  test("sjekker bare migreringer nyere enn 0010", () => {
    const drop = `DROP TABLE "a";`;
    expect(
      sjekkMigreringer([
        { navn: "0010_gammel.sql", sql: drop },
        { navn: "0011_ny.sql", sql: drop },
      ]),
    ).toEqual([`0011_ny.sql: ${drop}`]);
  });

  test("leser nummeret fra filnavnet", () => {
    expect(migreringsnummer("0011_ny.sql")).toBe(11);
    expect(migreringsnummer("_journal.json")).toBeNull();
  });
});
