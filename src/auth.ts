import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import PostgresAdapter from "@auth/pg-adapter";
import { randomInt } from "node:crypto";
import { accountsPool } from "@/lib/accounts-db";

// Optional sign-in (8 Dec 2026, owner's choice): Google, or a 6-digit code sent by email. The email has the code
// only, no sign-in link: mail scanners (Outlook Safe Links) open links in mail and would use the code up. Sessions are signed cookies (JWT), so a page view needs no database call; the database holds
// users, linked Google accounts, pending codes and saved jobs. Codes and sends are rate-limited in
// app/api/auth/[...nextauth]/route.ts.

export const CODE_MINUTES = 10;

const FROM = process.env.EMAIL_FROM || "India Job Notice <signin@indiajobnotice.com>";

async function sendCode({ identifier, token }: { identifier: string; token: string }) {
  const subject = `${token} is your India Job Notice sign-in code`;
  const text = `Your sign-in code is ${token}\n\nType it on the sign-in page. It works for ${CODE_MINUTES} minutes.\n\nIf you did not ask to sign in, ignore this email.\n\nIndia Job Notice · www.indiajobnotice.com`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#1a1f2e;max-width:480px">
<p>Your sign-in code is</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:8px 0 16px">${token}</p>
<p>Type it on the sign-in page. It works for ${CODE_MINUTES} minutes.</p>
<p style="color:#5b6475;font-size:14px">If you did not ask to sign in, ignore this email.</p>
<p style="color:#5b6475;font-size:14px">India Job Notice · www.indiajobnotice.com</p></div>`;
  const key = process.env.AUTH_RESEND_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      // on localhost the code is printed and kept in .local/ (gitignored), so sign-in can be tried without mail
      console.log(`[sign-in code for ${identifier}] ${token}`);
      const { mkdir, writeFile } = await import("node:fs/promises");
      await mkdir(".local", { recursive: true });
      await writeFile(".local/last-signin-code.txt", `${identifier} ${token}\n`);
      return;
    }
    throw new Error("AUTH_RESEND_KEY is not set");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: identifier, subject, text, html }),
  });
  if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PostgresAdapter(accountsPool()),
  session: { strategy: "jwt", maxAge: 60 * 24 * 60 * 60 },
  pages: { signIn: "/signin", verifyRequest: "/signin", error: "/signin" },
  providers: [
    // Google says the address is verified, so a Google sign-in joins the account made with a code to that address
    Google({ allowDangerousEmailAccountLinking: true }),
    Resend({
      from: FROM,
      maxAge: CODE_MINUTES * 60,
      generateVerificationToken: () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
      sendVerificationRequest: sendCode,
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
