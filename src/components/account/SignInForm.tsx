"use client";

import { useState, useSyncExternalStore } from "react";
import { signIn } from "next-auth/react";

// Google, or an email code (8 Dec 2026). The code is checked by going to Auth.js's own email link with the code
// as its token; a wrong or old code comes back here with ?error=Verification, so the address is remembered for the
// second step in sessionStorage.

const KEY = "ijn_signin_email";

const MESSAGES: Record<string, string> = {
  Verification: "That code is wrong or has expired. Try again, or ask for a new code.",
  TooMany: "Too many tries. Wait 15 minutes, then try again.",
  OAuthAccountNotLinked: "This email is already used with another way of signing in. Use that way.",
  AccessDenied: "Sign-in was cancelled.",
};

const field = "mt-1 block w-full min-h-[48px] rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-navy";
const primary = "w-full min-h-[48px] rounded-lg bg-navy-solid hover:bg-navy-strong text-white font-bold disabled:opacity-60";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const noSubscribe = () => () => {};
function readSaved(): string {
  try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; /* private mode */ }
}

export function SignInForm({ next, error }: { next: string; error?: string }) {
  // back from a wrong code: the address and the code box again (read once the page runs in the browser)
  const saved = useSyncExternalStore(noSubscribe, readSaved, () => "");
  const back = error === "Verification" && saved ? saved : "";
  return <Form key={back} next={next} error={error} initialEmail={back} />;
}

function Form({ next, error, initialEmail }: { next: string; error?: string; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [step, setStep] = useState<"email" | "code">(initialEmail ? "code" : "email");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(error ? MESSAGES[error] || "Sign-in did not work. Please try again." : "");

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setMessage("Enter a valid email address.");
    setBusy(true);
    setMessage("");
    const res = await signIn("resend", { email: address, redirect: false, redirectTo: next }).catch(() => null);
    setBusy(false);
    if (!res || res.error) {
      const kind = res?.error || (res?.status === 429 ? "TooMany" : "");
      return setMessage(MESSAGES[kind] || "The code could not be sent. Please try again in a minute.");
    }
    try { sessionStorage.setItem(KEY, address); } catch { /* private mode */ }
    setCode("");
    setStep("code");
  }

  function checkCode(e: React.FormEvent) {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) return setMessage("The code has 6 digits.");
    setBusy(true);
    const q = new URLSearchParams({ token: digits, email: email.trim().toLowerCase(), callbackUrl: next });
    // Auth.js's callback is an API route that sets the cookie and redirects: a full page load, not a client route
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/api/auth/callback/resend?${q}`;
  }

  return (
    <div className="mt-6 space-y-5">
      {message && (
        <p role="alert" className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-sm text-ink">{message}</p>
      )}

      {step === "email" ? (
        <>
          <button type="button" disabled={busy} onClick={() => { setBusy(true); void signIn("google", { redirectTo: next }); }}
            className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-lg border border-line bg-surface text-ink font-bold hover:border-navy disabled:opacity-60">
            <GoogleMark />
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
          </div>
          <form onSubmit={sendCode} className="space-y-3" noValidate>
            <label htmlFor="signin-email" className="block text-sm font-semibold text-ink">
              Email address
              <input id="signin-email" type="email" inputMode="email" autoComplete="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} className={field} />
            </label>
            <button type="submit" disabled={busy} className={primary}>{busy ? "Sending…" : "Email me a code"}</button>
          </form>
        </>
      ) : (
        <form onSubmit={checkCode} className="space-y-3" noValidate>
          <p className="text-base text-ink-2">
            We sent a 6-digit code to <strong className="text-ink">{email}</strong>. It works for 10 minutes. Check your spam
            folder if it does not arrive.
          </p>
          <label htmlFor="signin-code" className="block text-sm font-semibold text-ink">
            Code
            <input id="signin-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={`${field} tracking-[0.4em] text-xl font-bold`} />
          </label>
          <button type="submit" disabled={busy} className={primary}>{busy ? "Signing in…" : "Sign in"}</button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button type="button" onClick={() => { setStep("email"); setMessage(""); }} className="min-h-[44px] text-navy underline">
              Use a different email
            </button>
            <button type="button" disabled={busy} onClick={() => void sendCode()} className="min-h-[44px] text-navy underline">
              Send a new code
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
