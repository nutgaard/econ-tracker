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
import { INDEKSER } from "../domain/indekskurs";
import { KATEGORIER, KILDER } from "../domain/konto";
import { KONTOTYPER } from "../domain/kontotype";
import { KRYPTOKILDER } from "../domain/krypto";

export const kategori = pgEnum("kategori", KATEGORIER);
export const kilde = pgEnum("kilde", KILDER);
export const indeks = pgEnum("indeks", INDEKSER);
export const kryptokilde = pgEnum("kryptokilde", KRYPTOKILDER);
export const kontotype = pgEnum("kontotype", KONTOTYPER);

const manedFormat = (kolonne: unknown) => sql`${kolonne} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`;

const opprettet = () => timestamp("opprettet", { withTimezone: true }).notNull().defaultNow();

/** Én eiendel eller gjeldspost som følges over tid. */
export const konto = pgTable(
  "konto",
  {
    id: serial("id").primaryKey(),
    navn: text("navn").notNull(),
    kategori: kategori("kategori").notNull(),
    /** Hvordan saldoen fylles ut i månedsavslutningen. Kilden følger av den (se kildeFor). */
    kontotype: kontotype("kontotype").notNull().default("manuell"),
    /** Eiendelstype for verdsettelsesrabatt (f.eks. «aksjefond», «krypto»). Null gir full verdi. */
    eiendelstype: text("eiendelstype"),
    /** Null betyr at kontoen er åpen. Historikken blir liggende når kontoen avsluttes. */
    avsluttet: date("avsluttet", { mode: "string" }),
    /** Gjeld med pant i boligen (boliglån, fellesgjeld) teller med i belåningsgraden. */
    pantIBolig: boolean("pant_i_bolig").notNull().default(false),
    /** Satt bare for en kryptokonto. Appen skriver «manuell»; «coinbase» er igjen fra tidligere automatisk henting. */
    kryptokilde: kryptokilde("kryptokilde"),
    opprettet: opprettet(),
  },
  (t) => [
    check("konto_kryptokilde_bare_for_krypto", sql`(${t.kryptokilde} is not null) = (${t.kontotype} = 'krypto')`),
  ],
);

/** Saldoene på alle kontoer ved utgangen av en måned. */
export const manedsavslutning = pgTable(
  "manedsavslutning",
  {
    id: serial("id").primaryKey(),
    /** Måned på formen «ÅÅÅÅ-MM». */
    maned: text("maned").notNull().unique(),
    opprettet: opprettet(),
  },
  (t) => [check("maned_format", manedFormat(t.maned))],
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

/** Et fond eller annet verdipapir. Identifikatoren brukes til å slå opp kursen. */
export const verdipapir = pgTable("verdipapir", {
  id: serial("id").primaryKey(),
  navn: text("navn").notNull(),
  identifikator: text("identifikator").notNull().unique(),
  opprettet: opprettet(),
});

/** Kjøp (positivt antall) eller salg (negativt antall) av fondsandeler på en fondskonto. */
export const fondstransaksjon = pgTable(
  "fondstransaksjon",
  {
    id: serial("id").primaryKey(),
    kontoId: integer("konto_id")
      .notNull()
      .references(() => konto.id, { onDelete: "cascade" }),
    verdipapirId: integer("verdipapir_id")
      .notNull()
      .references(() => verdipapir.id, { onDelete: "restrict" }),
    dato: date("dato", { mode: "string" }).notNull(),
    antall: numeric("antall", { precision: 20, scale: 6, mode: "number" }).notNull(),
    andelskurs: numeric("andelskurs", { precision: 16, scale: 6, mode: "number" }).notNull(),
    /**
     * Satt for transaksjoner fra importen, så regnearket kan importeres på nytt
     * uten duplikater. Null for transaksjoner ført i appen, så to like kjøp samme
     * dag kan føres.
     */
    importnokkel: text("importnokkel").unique("fondstransaksjon_importnokkel"),
    opprettet: opprettet(),
  },
  (t) => [
    check("fondstransaksjon_antall_ikke_null", sql`${t.antall} <> 0`),
    check("fondstransaksjon_andelskurs_positiv", sql`${t.andelskurs} > 0`),
    index("fondstransaksjon_konto_idx").on(t.kontoId),
  ],
);

/**
 * Kursen på et verdipapir en dag. En manuell kurs og en hentet kurs kan finnes
 * samme dag, og den manuelle går foran (se kursFor).
 */
export const verdipapirkurs = pgTable(
  "verdipapirkurs",
  {
    id: serial("id").primaryKey(),
    verdipapirId: integer("verdipapir_id")
      .notNull()
      .references(() => verdipapir.id, { onDelete: "cascade" }),
    dato: date("dato", { mode: "string" }).notNull(),
    verdi: numeric("verdi", { precision: 16, scale: 6, mode: "number" }).notNull(),
    kilde: kilde("kilde").notNull(),
    oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("verdipapirkurs_verdipapir_dato_kilde").on(t.verdipapirId, t.dato, t.kilde),
    check("verdipapirkurs_positiv", sql`${t.verdi} > 0`),
  ],
);

/**
 * Antall BTC på en kryptokonto en dag. En hentet beholdning (fra før) og en
 * manuell kan finnes samme dag, og den manuelle går foran (se beholdningFor).
 */
export const kryptobeholdning = pgTable(
  "kryptobeholdning",
  {
    id: serial("id").primaryKey(),
    kontoId: integer("konto_id")
      .notNull()
      .references(() => konto.id, { onDelete: "cascade" }),
    dato: date("dato", { mode: "string" }).notNull(),
    antall: numeric("antall", { precision: 20, scale: 8, mode: "number" }).notNull(),
    kilde: kilde("kilde").notNull(),
    oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("kryptobeholdning_konto_dato_kilde").on(t.kontoId, t.dato, t.kilde),
    check("kryptobeholdning_ikke_negativ", sql`${t.antall} >= 0`),
  ],
);

/** Kjøpesummen (inkludert fellesgjeld) og boligprisindeksen ved kjøp for en boligkonto. */
export const bolig = pgTable("bolig", {
  kontoId: integer("konto_id")
    .primaryKey()
    .references(() => konto.id, { onDelete: "cascade" }),
  kjopesum: numeric("kjopesum", { precision: 16, scale: 2, mode: "number" }).notNull(),
  indeksVedKjop: numeric("indeks_ved_kjop", { precision: 12, scale: 4, mode: "number" }).notNull(),
});

/**
 * Kursen på en indeks (BTC/NOK, boligprisindeksen) en dag. Kurser for verdipapirer
 * ligger i verdipapirkurs. En manuell og en hentet kurs kan finnes samme dag, og
 * den manuelle går foran. Boligprisindeksen er månedlig og dateres den første.
 */
export const indekskurs = pgTable(
  "indekskurs",
  {
    id: serial("id").primaryKey(),
    indeks: indeks("indeks").notNull(),
    dato: date("dato", { mode: "string" }).notNull(),
    verdi: numeric("verdi", { precision: 16, scale: 6, mode: "number" }).notNull(),
    kilde: kilde("kilde").notNull(),
    oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("indekskurs_indeks_dato_kilde").on(t.indeks, t.dato, t.kilde),
    check("indekskurs_positiv", sql`${t.verdi} > 0`),
  ],
);

/** Formuesverdien på en bolig for et inntektsår, ført fra skattemeldingen. */
export const formuesverdi = pgTable(
  "formuesverdi",
  {
    id: serial("id").primaryKey(),
    kontoId: integer("konto_id")
      .notNull()
      .references(() => konto.id, { onDelete: "cascade" }),
    aar: integer("aar").notNull(),
    verdi: numeric("verdi", { precision: 16, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [unique("formuesverdi_konto_aar").on(t.kontoId, t.aar)],
);

/** Verdsettelsesrabatt per inntektsår og eiendelstype, som andel (0,2 = 20 %). */
export const verdsettelsesrabatt = pgTable(
  "verdsettelsesrabatt",
  {
    id: serial("id").primaryKey(),
    aar: integer("aar").notNull(),
    eiendelstype: text("eiendelstype").notNull(),
    sats: numeric("sats", { precision: 6, scale: 5, mode: "number" }).notNull(),
  },
  (t) => [
    unique("verdsettelsesrabatt_aar_type").on(t.aar, t.eiendelstype),
    check("verdsettelsesrabatt_sats", sql`${t.sats} >= 0 and ${t.sats} <= 1`),
  ],
);

/**
 * Utfallet av siste henting per mål (verdipapir, indeks eller konto), skrevet av
 * den daglige jobben. Utkastet bruker den til å melde et hull med lenke til
 * kilden og grunnen til at hentingen feilet.
 */
export const kildestatus = pgTable("kildestatus", {
  /** «verdipapir:3», «indeks:btc-nok» eller «konto:5» (se maalnokkel). */
  maal: text("maal").primaryKey(),
  kilde: text("kilde").notNull(),
  lenke: text("lenke").notNull(),
  /** Feilmeldingen fra siste henting, eller null om den gikk bra. */
  melding: text("melding"),
  oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Tilgangen til banken etter BankID-innlogging (ADR 0006). Én rad. Refresh
 * tokenet kan også flytte penger, så det lagres kryptert med BANK_TOKEN_KEY.
 */
export const banktilkobling = pgTable(
  "banktilkobling",
  {
    id: integer("id").primaryKey().default(1),
    /** Kryptert (se src/lib/kryptering.ts). Aldri i klartekst eller i en logg. */
    refreshToken: text("refresh_token").notNull(),
    /** Når refresh tokenet går ut, og eieren må logge inn med BankID på nytt. */
    refreshTokenUtloper: timestamp("refresh_token_utloper", { withTimezone: true }).notNull(),
    oppdatert: timestamp("oppdatert", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("banktilkobling_en_rad", sql`${t.id} = 1`)],
);

/**
 * En konto slik banken oppga den ved siste henting. Knyttes til én konto i appen,
 * som da får kontotypen bank og saldoen hentet av den daglige jobben.
 */
export const bankkonto = pgTable("bankkonto", {
  /** Bankens egen nøkkel for kontoen. */
  nokkel: text("nokkel").primaryKey(),
  navn: text("navn").notNull(),
  kredittkort: boolean("kredittkort").notNull().default(false),
  kontoId: integer("konto_id")
    .unique("bankkonto_konto")
    .references(() => konto.id, { onDelete: "set null" }),
  /** Siste gang banken oppga kontoen. */
  sistSett: timestamp("sist_sett", { withTimezone: true }).notNull().defaultNow(),
  /**
   * Når all historikken med transaksjoner ble hentet. Null etter en ny
   * innlogging, og da henter neste henting all historikken på nytt.
   */
  historikkHentet: timestamp("historikk_hentet", { withTimezone: true }),
});

/**
 * En bokført transaksjon på en konto i banken (ADR 0006). Nøkkelen lages av
 * innholdet (se medNokler), så en ny henting oppdaterer i stedet for å lage duplikater.
 */
export const banktransaksjon = pgTable(
  "banktransaksjon",
  {
    nokkel: text("nokkel").primaryKey(),
    bankkonto: text("bankkonto")
      .notNull()
      .references(() => bankkonto.nokkel, { onDelete: "cascade" }),
    dato: date("dato", { mode: "string" }).notNull(),
    /** Negativt når penger går ut av kontoen. */
    belop: numeric("belop", { precision: 16, scale: 2, mode: "number" }).notNull(),
    valuta: text("valuta").notNull(),
    /** Bankens rå tekst. Inngår i nøkkelen. */
    tekst: text("tekst").notNull(),
    /** Bankens rensede tekst, som vises når den finnes. */
    renTekst: text("ren_tekst"),
    motpart: text("motpart"),
    /** Kontonummeret til motparten. Gis aldri til en språkmodell. */
    motkonto: text("motkonto"),
    typekode: text("typekode"),
    hentet: timestamp("hentet", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("banktransaksjon_dato_idx").on(t.dato)],
);
