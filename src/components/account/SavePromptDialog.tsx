"use client";

import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { Bookmark, X } from "lucide-react";
import { GoogleMark } from "./SignInForm";
import { PENDING_SAVE, type SignInAsk } from "@/lib/watchlist";

export function SavePromptDialog({ ask, onClose }: { ask: SignInAsk; onClose: () => void }) {
  const from = ask.from;
  const ref = useRef<HTMLDialogElement>(null);
  const google = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    google.current?.focus();
  }, []);

  const notNow = () => onClose();
  const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";

  return (
    <dialog
      ref={ref}
      aria-labelledby="save-prompt-title"
      onCancel={(e) => { e.preventDefault(); notNow(); }}
      onClick={(e) => { if (e.target === ref.current) notNow(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-line bg-surface p-0 text-ink shadow-xl save-prompt"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-navy" aria-hidden>
            <Bookmark className="h-5 w-5" />
          </span>
          <button type="button" onClick={notNow} aria-label="Close"
            className="-mr-2 -mt-2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <h2 id="save-prompt-title" className="mt-3 text-lg font-bold">
          {from === "saved" ? "Sign in to see your saved jobs" : "Sign in to save this job"}
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">
          Your saved jobs then stay with you on every phone and computer.
        </p>
        <button ref={google} type="button" disabled={busy}
          onClick={() => {
            setBusy(true);
            try { if (ask.jobId) localStorage.setItem(PENDING_SAVE, ask.jobId); } catch { /* private mode */ }
            void signIn("google", { redirectTo: here });
          }}
          className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg border border-line bg-surface font-bold text-ink hover:border-navy disabled:opacity-60">
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        <button type="button" onClick={notNow}
          className="mt-2 min-h-[44px] w-full rounded-lg text-sm font-semibold text-ink-2 hover:text-ink">
          Not now
        </button>
        <p className="mt-3 text-center text-xs text-muted">We keep only your name and email from Google.</p>
      </div>
    </dialog>
  );
}
