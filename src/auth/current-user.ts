import "server-only";
import { redirect } from "next/navigation";
import { auth } from ".";
import { LOGIN_PATH } from "./access";
import { isSignedIn } from "./session";

export type CurrentUser = { email: string };

/**
 * Tilgangskontroll i sidene selv, i tillegg til proxy.
 * Sender uinnloggede til innloggingssiden.
 */
export async function requireUser(): Promise<CurrentUser> {
  const session = await auth();
  if (!isSignedIn(session)) redirect(LOGIN_PATH);
  return { email: session.user?.email ?? "" };
}
