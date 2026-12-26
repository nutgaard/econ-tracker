import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { KATEGORIER, KILDER } from "../domain/konto";

export const kategori = pgEnum("kategori", KATEGORIER);
export const kilde = pgEnum("kilde", KILDER);

const opprettet = () => timestamp("opprettet", { withTimezone: true }).notNull().defaultNow();

/** Én eiendel eller gjeldspost som følges over tid. */
export const konto = pgTable("konto", {
  id: serial("id").primaryKey(),
  navn: text("navn").notNull(),
  kategori: kategori("kategori").notNull(),
  /** Hvordan saldoen fylles ut i månedsavslutningen. */
  kilde: kilde("kilde").notNull().default("manuell"),
  /** Eiendelstype for verdsettelsesrabatt (f.eks. «aksjefond», «krypto»). Null gir full verdi. */
  eiendelstype: text("eiendelstype"),
  /** Null betyr at kontoen er åpen. Historikken blir liggende når kontoen avsluttes. */
  avsluttet: date("avsluttet", { mode: "string" }),
  opprettet: opprettet(),
});

/** Saldoene på alle kontoer ved utgangen av en måned. */
export const manedsavslutning = pgTable(
  "manedsavslutning",
  {
    id: serial("id").primaryKey(),
    /** Måned på formen «ÅÅÅÅ-MM». */
    maned: text("maned").notNull().unique(),
    opprettet: opprettet(),
  },
  (t) => [check("maned_format", sql`${t.maned} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`)],
);

/**
 * Verdien av en konto. Hører enten til en månedsavslutning eller er en nåstatus
 * (med dato), aldri begge. Gjeld lagres som positivt beløp.
 */
export const saldo = pgTable(
  "saldo",
  {
    id: serial("id").primaryKey(),
    kontoId: integer("konto_id")
      .notNull()
      .references(() => konto.id, { onDelete: "cascade" }),
    manedsavslutningId: integer("manedsavslutning_id").references(() => manedsavslutning.id, {
      onDelete: "cascade",
    }),
    /** Satt når saldoen er en nåstatus i stedet for en del av en månedsavslutning. */
    nastatusDato: date("nastatus_dato", { mode: "string" }),
    belop: numeric("belop", { precision: 16, scale: 2, mode: "number" }).notNull(),
    kilde: kilde("kilde").notNull(),
    /** En utregnet eller hentet saldo som er rettet for hånd. */
    overstyrt: boolean("overstyrt").notNull().default(false),
    oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("saldo_konto_manedsavslutning").on(t.kontoId, t.manedsavslutningId),
    unique("saldo_konto_nastatus").on(t.kontoId, t.nastatusDato),
    check(
      "saldo_manedsavslutning_eller_nastatus",
      sql`(${t.manedsavslutningId} is null) <> (${t.nastatusDato} is null)`,
    ),
    index("saldo_manedsavslutning_idx").on(t.manedsavslutningId),
  ],
);
