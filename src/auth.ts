import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import PostgresAdapter from "@auth/pg-adapter";
import { accountsPool } from "@/lib/accounts-db";

// Optional sign-in (8 Dec 2026, owner's choice): Google only (the email code was dropped the same day). Sessions
// are signed cookies (JWT), so a page view needs no database call; the database holds users, their linked Google
// accounts and saved jobs.

// Google's tokens are not kept: we never call Google for the user, so only the link to the Google account is stored
const base = PostgresAdapter(accountsPool());
const adapter: typeof base = {
  ...base,
  linkAccount: (account) => base.linkAccount!({
    ...account, access_token: undefined, refresh_token: undefined, id_token: undefined, expires_at: undefined, scope: undefined,
  }),
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  session: { strategy: "jwt", maxAge: 60 * 24 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
  providers: [Google],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
