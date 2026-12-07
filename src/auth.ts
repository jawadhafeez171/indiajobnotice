import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import PostgresAdapter from "@auth/pg-adapter";
import { accountsPool } from "@/lib/accounts-db";

// Optional sign-in (8 Dec 2026, owner's choice): Google only (the email code was dropped the same day). Sessions
// are signed cookies (JWT), so a page view needs no database call; the database holds users, their linked Google
// accounts and saved jobs.

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PostgresAdapter(accountsPool()),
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
