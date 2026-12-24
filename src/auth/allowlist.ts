/** En innlogget profil slik OAuth-leverandøren oppgir den. */
export type Identity = { email: string | null | undefined; emailVerified: boolean };

const normalize = (email: string) => email.trim().toLowerCase();

function parseAllowlist(allowlist: string | undefined): string[] {
  return (allowlist ?? "").split(",").map(normalize).filter(Boolean);
}

/**
 * Slipper bare inn verifiserte e-postadresser som står på hvitelisten
 * (kommaseparert, f.eks. fra miljøvariabelen ALLOWED_EMAILS).
 */
export function isAllowed({ email, emailVerified }: Identity, allowlist: string | undefined): boolean {
  if (!email || !emailVerified) return false;
  return parseAllowlist(allowlist).includes(normalize(email));
}
