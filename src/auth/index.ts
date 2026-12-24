import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { isAllowed } from "./allowlist";
import { LOGIN_PATH } from "./access";
import { identityFor } from "./identity";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub, Google],
  pages: { signIn: LOGIN_PATH, error: LOGIN_PATH },
  callbacks: {
    async signIn({ user, account, profile }) {
      return isAllowed(await identityFor(user.email, account, profile), process.env.ALLOWED_EMAILS);
    },
  },
});
