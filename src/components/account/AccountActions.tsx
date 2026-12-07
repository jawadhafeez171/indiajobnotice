"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { forgetAccount } from "@/lib/account";

// Sign out and delete (8 Dec 2026). Either way the jobs saved on this phone stay on it.
export function AccountActions() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function out() {
    setBusy(true);
    forgetAccount();
    await signOut({ redirectTo: "/" });
  }

  async function remove() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/account/delete", { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      return setError("The account could not be deleted. Please try again.");
    }
    forgetAccount();
    await signOut({ redirectTo: "/" });
  }

  return (
    <div className="mt-8 space-y-6">
      <button type="button" onClick={out} disabled={busy}
        className="w-full min-h-[48px] rounded-lg border border-line bg-surface font-bold text-ink hover:border-navy disabled:opacity-60">
        Sign out
      </button>
      <div className="rounded-xl border border-line bg-surface px-4 py-4">
        <h2 className="text-base font-bold text-ink">Delete account</h2>
        <p className="mt-1 text-sm text-ink-2">
          Removes your email, name and the saved jobs kept with the account. Jobs saved on this phone stay on it.
        </p>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{error}</p>}
        {confirming ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={remove} disabled={busy}
              className="min-h-[44px] px-4 rounded-lg bg-danger-solid hover:opacity-90 text-white font-bold disabled:opacity-60">
              Yes, delete my account
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy}
              className="min-h-[44px] px-4 rounded-lg border border-line font-bold text-ink">
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)}
            className="mt-3 min-h-[44px] px-4 rounded-lg border border-danger text-danger font-bold hover:bg-danger-tint">
            Delete my account
          </button>
        )}
      </div>
    </div>
  );
}
