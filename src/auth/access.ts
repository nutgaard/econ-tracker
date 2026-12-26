/**
 * Hva som skal skje med en forespørsel: slippes gjennom, sendes til
 * innloggingssiden (sider) eller avvises med 401 (API-ruter).
 */
export type Access = "allow" | "login" | "unauthorized";

export const LOGIN_PATH = "/login";

/** Vercel Cron sender ingen økt. Cron-rutene sjekker selv CRON_SECRET (se cron.ts). */
export const CRON_PATH = "/api/cron";

/** Stier som må være åpne: innlogging og cron-rutene. */
const PUBLIC_PREFIXES = [
  LOGIN_PATH,
  "/api/auth",
  CRON_PATH,
  // PROTOTYPE: bare på prototype-grenen og bare i dev.
  ...(process.env.NODE_ENV === "production" ? [] : ["/prototype"]),
];

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function decideAccess(pathname: string, signedIn: boolean): Access {
  if (signedIn) return "allow";
  if (PUBLIC_PREFIXES.some((prefix) => isUnder(pathname, prefix))) return "allow";
  return isUnder(pathname, "/api") ? "unauthorized" : "login";
}
