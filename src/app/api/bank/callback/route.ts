import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/current-user";
import { banklager } from "@/db/bank";
import { lesCallback, type Bankfeilkode } from "@/domain/bank";
import { feilmelding } from "@/domain/kurshenting";
import { bankadapter, henterMedTidsavbrudd } from "@/kilder";
import { kobleTilBanken } from "@/kilder/bankhenting";
import { TILSTANDSKAPSEL } from "../tilstand";

export const dynamic = "force-dynamic";
// Hele historikken med transaksjoner hentes før eieren sendes tilbake.
export const maxDuration = 300;

async function koble(request: Request): Promise<Bankfeilkode | null> {
  const kapsler = await cookies();
  const tilstand = kapsler.get(TILSTANDSKAPSEL.navn)?.value;
  kapsler.delete({ name: TILSTANDSKAPSEL.navn, path: TILSTANDSKAPSEL.valg.path });

  const parametre = new URL(request.url).searchParams;
  const lest = lesCallback(
    { code: parametre.get("code"), state: parametre.get("state"), error: parametre.get("error") },
    tilstand,
  );
  if (lest.type === "feil") return lest.feil;

  const adapter = bankadapter(henterMedTidsavbrudd, process.env);
  if (adapter.type === "feil") return "oppsett";
  try {
    const feil = await kobleTilBanken(lest, adapter.bank, banklager(adapter.nokkel), new Date());
    // Koblingen er gjort. Det som mangler, kommer med den daglige jobben.
    for (const melding of feil) console.error(`Henting etter koblingen til banken feilet: ${melding}`);
    return null;
  } catch (grunn) {
    // Meldingen fra adapteren inneholder aldri tokenet eller svaret fra banken.
    console.error(`Koblingen til banken feilet: ${feilmelding(grunn)}`);
    return "veksling";
  }
}

/**
 * Banken sender eieren hit etter BankID-innloggingen (SB1_REDIRECT_URI). Koden
 * byttes mot tokenene, og refresh tokenet lagres kryptert. Kontoene og all
 * historikken med transaksjoner hentes med en gang.
 */
export async function GET(request: Request) {
  await requireUser();
  const feil = await koble(request);
  redirect(feil ? `/bank?feil=${feil}` : "/bank?koblet=1");
}
