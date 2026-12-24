import "server-only";
import type { Session } from "next-auth";
import { isAllowed } from "./allowlist";

/**
 * En økt teller bare så lenge e-postadressen fortsatt står på hvitelisten,
 * så en adresse som fjernes mister tilgang med en gang.
 * Adressen ble verifisert ved innlogging.
 */
export function isSignedIn(session: Session | null): session is Session {
  return isAllowed({ email: session?.user?.email, emailVerified: true }, process.env.ALLOWED_EMAILS);
}
