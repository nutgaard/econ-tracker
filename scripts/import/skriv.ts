// Det tynne databaselaget i importen: skriver en ferdig importplan i én
// transaksjon. Alt skrives med upsert eller «on conflict do nothing», så en ny
// kjøring gir samme resultat uten duplikater.
import { inArray, sql } from "drizzle-orm";
import type { NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "../../src/db/schema";
import type { Importplan, KontoImport } from "./importplan";

const { fondstransaksjon, formuesverdi, konto, manedsavslutning, saldo, verdipapir, verdsettelsesrabatt } = schema;

type Database = NeonDatabase<typeof schema>;
type Transaksjon = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type Opptelling = {
  nyeKontoer: number;
  saldoer: number;
  formuesverdier: number;
  verdsettelsesrabatter: number;
  nyeFondstransaksjoner: number;
};

/** Ny konto fra importen, med kontotypen fra importplanen. */
const nyKonto = (k: KontoImport) => ({
  navn: k.navn,
  kategori: k.kategori,
  kontotype: k.kontotype,
  eiendelstype: k.eiendelstype ?? null,
  pantIBolig: k.pantIBolig ?? false,
  // Kryptobeholdningen føres alltid for hånd, også om oppsettet sier «coinbase».
  kryptokilde: k.kontotype === "krypto" ? ("manuell" as const) : null,
});

/** Kontoene kobles på navn. En konto som finnes fra før, brukes som den er. */
async function sikreKontoer(tx: Transaksjon, kontoer: readonly KontoImport[]): Promise<{ id: Map<string, number>; nye: number }> {
  const finnes = await tx.select({ id: konto.id, navn: konto.navn }).from(konto);
  const navn = finnes.map((k) => k.navn);
  const dobbel = kontoer.find((k) => navn.filter((n) => n === k.navn).length > 1);
  if (dobbel) throw new Error(`Det finnes flere kontoer som heter «${dobbel.navn}». Gi dem ulike navn først.`);
  const mangler = kontoer.filter((k) => !navn.includes(k.navn));
  const nye = mangler.length > 0 ? await tx.insert(konto).values(mangler.map(nyKonto)).returning({ id: konto.id, navn: konto.navn }) : [];
  return { id: new Map([...finnes, ...nye].map((k) => [k.navn, k.id])), nye: nye.length };
}

async function sikreManedsavslutninger(tx: Transaksjon, maaneder: readonly string[]): Promise<Map<string, number>> {
  if (maaneder.length === 0) return new Map();
  await tx.insert(manedsavslutning).values(maaneder.map((maned) => ({ maned }))).onConflictDoNothing();
  const rader = await tx
    .select({ id: manedsavslutning.id, maned: manedsavslutning.maned })
    .from(manedsavslutning)
    .where(inArray(manedsavslutning.maned, [...maaneder]));
  return new Map(rader.map((r) => [r.maned, r.id]));
}

async function sikreVerdipapirer(tx: Transaksjon, plan: Importplan): Promise<Map<string, number>> {
  if (plan.verdipapirer.length === 0) return new Map();
  await tx.insert(verdipapir).values(plan.verdipapirer).onConflictDoNothing({ target: verdipapir.identifikator });
  const rader = await tx
    .select({ id: verdipapir.id, identifikator: verdipapir.identifikator })
    .from(verdipapir)
    .where(inArray(verdipapir.identifikator, plan.verdipapirer.map((v) => v.identifikator)));
  return new Map(rader.map((r) => [r.identifikator, r.id]));
}

const finn = (map: Map<string, number>, nokkel: string) => {
  const id = map.get(nokkel);
  if (id === undefined) throw new Error(`Fant ikke «${nokkel}» i databasen`);
  return id;
};

/** Importerte saldoer er førte saldoer (kilde manuell), så utkastet rører dem aldri (ADR 0004). */
const importertSaldo = { kilde: "manuell" as const, overstyrt: false };
const erstattSaldo = { belop: sql`excluded.belop`, kilde: sql`excluded.kilde`, overstyrt: false, oppdatert: sql`now()` };

export async function skrivImport(database: Database, plan: Importplan): Promise<Opptelling> {
  return database.transaction(async (tx) => {
    const kontoer = await sikreKontoer(tx, plan.kontoer);
    const avslutninger = await sikreManedsavslutninger(tx, plan.manedsavslutninger.map((m) => m.maaned));
    const verdipapirer = await sikreVerdipapirer(tx, plan);

    const maanedssaldoer = plan.manedsavslutninger.flatMap((m) =>
      m.saldoer.map((s) => ({
        kontoId: finn(kontoer.id, s.konto),
        manedsavslutningId: finn(avslutninger, m.maaned),
        belop: s.belop,
        ...importertSaldo,
      })),
    );
    const nastatussaldoer = plan.nastatuser.flatMap((n) =>
      n.saldoer.map((s) => ({ kontoId: finn(kontoer.id, s.konto), nastatusDato: n.dato, belop: s.belop, ...importertSaldo })),
    );
    if (maanedssaldoer.length > 0) {
      await tx
        .insert(saldo)
        .values(maanedssaldoer)
        .onConflictDoUpdate({ target: [saldo.kontoId, saldo.manedsavslutningId], set: erstattSaldo });
    }
    if (nastatussaldoer.length > 0) {
      await tx
        .insert(saldo)
        .values(nastatussaldoer)
        .onConflictDoUpdate({ target: [saldo.kontoId, saldo.nastatusDato], set: erstattSaldo });
    }
    if (plan.formuesverdier.length > 0) {
      await tx
        .insert(formuesverdi)
        .values(plan.formuesverdier.map((f) => ({ kontoId: finn(kontoer.id, f.konto), aar: f.aar, verdi: f.verdi })))
        .onConflictDoUpdate({ target: [formuesverdi.kontoId, formuesverdi.aar], set: { verdi: sql`excluded.verdi` } });
    }
    if (plan.verdsettelsesrabatter.length > 0) {
      await tx
        .insert(verdsettelsesrabatt)
        .values(plan.verdsettelsesrabatter)
        .onConflictDoUpdate({
          target: [verdsettelsesrabatt.aar, verdsettelsesrabatt.eiendelstype],
          set: { sats: sql`excluded.sats` },
        });
    }
    const nyeTransaksjoner =
      plan.fondstransaksjoner.length > 0
        ? await tx
            .insert(fondstransaksjon)
            .values(
              plan.fondstransaksjoner.map((t) => ({
                kontoId: finn(kontoer.id, t.konto),
                verdipapirId: finn(verdipapirer, t.identifikator),
                dato: t.dato,
                antall: t.antall,
                andelskurs: t.andelskurs,
                importnokkel: t.importnokkel,
              })),
            )
            .onConflictDoNothing({ target: fondstransaksjon.importnokkel })
            .returning({ id: fondstransaksjon.id })
        : [];
    return {
      nyeKontoer: kontoer.nye,
      saldoer: maanedssaldoer.length + nastatussaldoer.length,
      formuesverdier: plan.formuesverdier.length,
      verdsettelsesrabatter: plan.verdsettelsesrabatter.length,
      nyeFondstransaksjoner: nyeTransaksjoner.length,
    };
  });
}
