import "server-only";
import type { Account, Profile } from "next-auth";
import type { Identity } from "./allowlist";

type GitHubEmail = { email: string; verified: boolean };

/**
 * GitHub-leverandøren i Auth.js godtar også uverifiserte e-postadresser,
 * så verifiseringen slås opp her med brukerens token.
 */
async function isVerifiedOnGitHub(email: string, accessToken: string): Promise<boolean> {
  const res = await fetch("https://api.github.com/user/emails", {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": "econ-tracker" },
  });
  if (!res.ok) return false;
  const emails = (await res.json()) as GitHubEmail[];
  return emails.some((entry) => entry.verified && entry.email.toLowerCase() === email.toLowerCase());
}

/** Henter e-postadressen og om leverandøren har verifisert den. */
export async function identityFor(
  email: string | null | undefined,
  account: Account | null | undefined,
  profile: Profile | undefined,
): Promise<Identity> {
  switch (account?.provider) {
    case "google":
      return { email, emailVerified: profile?.email_verified === true };
    case "github":
      return {
        email,
        emailVerified: !!email && !!account.access_token && (await isVerifiedOnGitHub(email, account.access_token)),
      };
    default:
      return { email, emailVerified: false };
  }
}
