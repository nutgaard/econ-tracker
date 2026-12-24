/**
 * Hva som skal skje med en forespørsel: slippes gjennom, sendes til
 * innloggingssiden (sider) eller avvises med 401 (API-ruter).
 */
export type Access = "allow" | "login" | "unauthorized";

export const LOGIN_PATH = "/login";

/** Stier som må være åpne for at man skal kunne logge inn. */
const PUBLIC_PREFIXES = [LOGIN_PATH, "/api/auth"];

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function decideAccess(pathname: string, signedIn: boolean): Access {
  if (signedIn) return "allow";
  if (PUBLIC_PREFIXES.some((prefix) => isUnder(pathname, prefix))) return "allow";
  return isUnder(pathname, "/api") ? "unauthorized" : "login";
}
